import type {
  ConsumptionPosting,
  OrgatexPort,
  OrgatexResult,
  RemoteBatch,
  RemoteComponent,
  RemoteRecipe,
} from './port.js';

/**
 * HTTP implementation of the OrgaTEX port, talking to the Dummy OrgaTEX today.
 *
 * ⚠️  This is the ONLY module in the station that knows an OrgaTEX URL exists.
 * Swapping to the real MES means replacing this file and nothing else — which is
 * what IR-07 is for, and what the architectural test in this unit asserts.
 */

export interface HttpAdapterOptions {
  readonly baseUrl: string;
  readonly timeoutMs?: number;
  /** Injectable for tests; defaults to global fetch. */
  readonly fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 5_000;

export function createHttpOrgatexAdapter(options: HttpAdapterOptions): OrgatexPort {
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function call<T>(
    path: string,
    init: RequestInit | undefined,
    parse: (body: unknown) => T | undefined,
  ): Promise<OrgatexResult<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    let response: Response;
    try {
      response = await doFetch(`${options.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
      });
    } catch (error) {
      // A timeout, a DNS failure and a refused connection are all the same thing to
      // the station: the MES is unreachable, so fall back to cache and queue for
      // sync (FR-31).
      return {
        ok: false,
        failure: {
          kind: 'UNREACHABLE',
          message: error instanceof Error ? error.message : 'network failure',
        },
      };
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      // 5xx is treated as unreachable rather than rejected: a server error is a
      // transport-level condition the station should ride out, whereas a 4xx means
      // the request itself was wrong and retrying it forever would loop.
      const kind = response.status >= 500 ? 'UNREACHABLE' : 'REJECTED';
      const message = `OrgaTEX responded ${String(response.status)}`;
      return {
        ok: false,
        failure:
          kind === 'UNREACHABLE'
            ? { kind, message }
            : { kind, status: response.status, message },
      };
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { ok: false, failure: { kind: 'MALFORMED', message: 'response was not JSON' } };
    }

    const parsed = parse(body);
    if (parsed === undefined) {
      return {
        ok: false,
        failure: { kind: 'MALFORMED', message: 'response did not match the expected shape' },
      };
    }
    return { ok: true, value: parsed };
  }

  return {
    async fetchBatches() {
      return call('/api/batches', undefined, (body) => {
        const batches = (body as { batches?: unknown }).batches;
        if (!Array.isArray(batches)) return undefined;
        const parsed = batches.map(parseBatch);
        return parsed.every((b): b is RemoteBatch => b !== undefined)
          ? (parsed)
          : undefined;
      });
    },

    async fetchBatch(batchId: string) {
      return call(`/api/batches/${encodeURIComponent(batchId)}`, undefined, parseBatch);
    },

    async fetchRecipe(batchId: string) {
      return call(
        `/api/batches/${encodeURIComponent(batchId)}/recipe`,
        undefined,
        (body): RemoteRecipe | undefined => {
          const raw = body as { batchId?: unknown; components?: unknown };
          if (typeof raw.batchId !== 'string' || !Array.isArray(raw.components)) {
            return undefined;
          }
          const components = raw.components.map(parseComponent);
          if (!components.every((c): c is RemoteComponent => c !== undefined)) {
            return undefined;
          }
          return { batchId: raw.batchId, components: components };
        },
      );
    },

    async postConsumption(posting: ConsumptionPosting) {
      return call(
        `/api/batches/${encodeURIComponent(posting.batchId)}/consumption`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            componentId: posting.componentId,
            // A string, deliberately. JSON.stringify of a number would emit an
            // IEEE-754 double and destroy a value that survived the database.
            actualQty: posting.actualQty,
            unit: posting.unit,
            lotId: posting.lotId,
            operatorId: posting.operatorId,
            overridden: posting.overridden ?? false,
            recordedAt: posting.recordedAt,
            idempotencyKey: posting.idempotencyKey,
          }),
        },
        (body) => {
          const raw = body as { accepted?: unknown; duplicate?: unknown };
          if (raw.accepted !== true) return undefined;
          return { duplicate: raw.duplicate === true };
        },
      );
    },
  };
}

const STATUSES = ['QUEUED', 'RELEASED', 'WEIGHING', 'COMPLETE'] as const;

function parseBatch(raw: unknown): RemoteBatch | undefined {
  const b = raw as Record<string, unknown>;
  if (
    typeof b['batchId'] !== 'string' ||
    typeof b['orderId'] !== 'string' ||
    typeof b['machine'] !== 'string' ||
    typeof b['shade'] !== 'string' ||
    typeof b['status'] !== 'string'
  ) {
    return undefined;
  }
  // An unknown status is NOT coerced to RELEASED. Coercing would make an
  // unschedulable batch selectable, which is the failure BR-03 exists to prevent.
  if (!(STATUSES as readonly string[]).includes(b['status'])) {
    return undefined;
  }
  return {
    batchId: b['batchId'],
    orderId: b['orderId'],
    machine: b['machine'],
    shade: b['shade'],
    status: b['status'] as RemoteBatch['status'],
  };
}

const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

function parseComponent(raw: unknown): RemoteComponent | undefined {
  const c = raw as Record<string, unknown>;
  const strings = [
    'id',
    'code',
    'name',
    'colour',
    'scaleId',
    'axisMax',
    'lotId',
    'containerId',
  ] as const;
  for (const key of strings) {
    if (typeof c[key] !== 'string') return undefined;
  }
  if (typeof c['sequence'] !== 'number') return undefined;
  if (c['unit'] !== 'g' && c['unit'] !== 'kg') return undefined;

  // Quantities MUST arrive as decimal strings. A JSON number here means the MES (or
  // a proxy) has already pushed the value through IEEE-754, and the damage cannot
  // be undone downstream — so it is rejected rather than accepted and hidden.
  for (const key of ['targetQty', 'toleranceQty', 'tareQty'] as const) {
    const value = c[key];
    if (typeof value !== 'string' || !DECIMAL_STRING.test(value)) return undefined;
  }

  return {
    id: c['id'] as string,
    code: c['code'] as string,
    name: c['name'] as string,
    colour: c['colour'] as string,
    sequence: c['sequence'],
    targetQty: c['targetQty'] as string,
    toleranceQty: c['toleranceQty'] as string,
    unit: c['unit'],
    scaleId: c['scaleId'] as string,
    axisMax: c['axisMax'] as string,
    lotId: c['lotId'] as string,
    containerId: c['containerId'] as string,
    tareQty: c['tareQty'] as string,
  };
}
