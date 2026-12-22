import type {
  ScaleFailure,
  ScalePort,
  ScaleReading,
  ScaleResult,
  ScaleSpec,
  Unsubscribe,
} from './port.js';

/**
 * HTTP + SSE implementation of the scale port, talking to the Dummy Scale today.
 *
 * ⚠️  The ONLY module in the station that knows a scale endpoint exists.
 *
 * **Never logs the stream.** At 20 Hz it would flood the log and bury every real
 * event (`coding-standards.md`).
 */

export interface SseAdapterOptions {
  readonly baseUrl: string;
  readonly timeoutMs?: number;
  /**
   * How long without a sample before the instrument is treated as gone.
   *
   * Detection is by sample-arrival timeout rather than a heartbeat: if samples stop
   * at 20 Hz the scale is gone, and this costs no extra traffic. 2 s is ~40 missed
   * samples — long enough to ride out a scheduling hiccup, short enough to satisfy
   * the 5 s reporting requirement in FR-34 with room to spare.
   */
  readonly silenceTimeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 5_000;
const DEFAULT_SILENCE_MS = 2_000;

export function createSseScaleAdapter(options: SseAdapterOptions): ScalePort {
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const silenceMs = options.silenceTimeoutMs ?? DEFAULT_SILENCE_MS;

  async function call<T>(
    path: string,
    init: RequestInit | undefined,
    parse: (body: unknown) => T | undefined,
  ): Promise<ScaleResult<T>> {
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
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      const failure: ScaleFailure =
        response.status === 404
          ? { kind: 'UNKNOWN_SCALE', message: body.error ?? 'unknown scale' }
          : body.error === 'SCALE_UNSTABLE'
            ? { kind: 'UNSTABLE', message: 'reading is moving' }
            : response.status >= 500
              ? { kind: 'UNREACHABLE', message: `scale responded ${String(response.status)}` }
              : { kind: 'REJECTED', message: body.error ?? `status ${String(response.status)}` };
      return { ok: false, failure };
    }

    const parsed = parse(await response.json());
    return parsed === undefined
      ? { ok: false, failure: { kind: 'REJECTED', message: 'unexpected response shape' } }
      : { ok: true, value: parsed };
  }

  return {
    async listScales() {
      return call('/api/scales', undefined, (body) => {
        const scales = (body as { scales?: unknown }).scales;
        return Array.isArray(scales) ? (scales as ScaleSpec[]) : undefined;
      });
    },

    async readWeight(scaleId: string) {
      return call(
        `/api/scales/${encodeURIComponent(scaleId)}/weight`,
        undefined,
        parseReading,
      );
    },

    async tare(scaleId: string) {
      return call(
        `/api/scales/${encodeURIComponent(scaleId)}/tare`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
        (body) => {
          const tareQty = (body as { tareQty?: unknown }).tareQty;
          return typeof tareQty === 'string' ? { tareQty } : undefined;
        },
      );
    },

    subscribe(scaleId, handlers): Unsubscribe {
      const controller = new AbortController();
      let silenceTimer: NodeJS.Timeout | undefined;
      let closed = false;

      const armSilence = (): void => {
        if (silenceTimer !== undefined) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          if (!closed) handlers.onSilence();
        }, silenceMs);
      };

      const run = async (): Promise<void> => {
        const response = await doFetch(
          `${options.baseUrl}/api/scales/${encodeURIComponent(scaleId)}/stream`,
          { signal: controller.signal },
        );
        if (response.body === null) {
          handlers.onSilence();
          return;
        }

        armSilence();
        const reader: ReadableStreamDefaultReader<Uint8Array> = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        for (;;) {
          const chunk = await reader.read();
          if (chunk.done || closed) break;
          buffer += decoder.decode(chunk.value, { stream: true });

          // SSE frames are separated by a blank line.
          let split = buffer.indexOf('\n\n');
          while (split !== -1) {
            const frame = buffer.slice(0, split);
            buffer = buffer.slice(split + 2);
            const payload = frame.startsWith('data: ') ? frame.slice(6) : undefined;
            if (payload !== undefined) {
              const reading = parseReading(JSON.parse(payload) as unknown);
              if (reading !== undefined) {
                armSilence();
                handlers.onReading(reading);
              }
            }
            split = buffer.indexOf('\n\n');
          }
        }
      };

      void run().catch(() => {
        // A dropped stream is indistinguishable from a dead instrument, and should
        // be: both mean the station can no longer see a weight.
        if (!closed) handlers.onSilence();
      });

      return () => {
        closed = true;
        if (silenceTimer !== undefined) clearTimeout(silenceTimer);
        controller.abort();
      };
    },
  };
}

const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

function parseReading(raw: unknown): ScaleReading | undefined {
  const r = raw as Record<string, unknown>;
  for (const key of ['netQty', 'grossQty', 'tareQty'] as const) {
    const value = r[key];
    // A weight arriving as a JSON number has already been through IEEE-754.
    if (typeof value !== 'string' || !DECIMAL_STRING.test(value)) return undefined;
  }
  if (typeof r['scaleId'] !== 'string') return undefined;
  if (r['unit'] !== 'g' && r['unit'] !== 'kg') return undefined;
  if (typeof r['timestamp'] !== 'number') return undefined;

  return {
    scaleId: r['scaleId'],
    netQty: r['netQty'] as string,
    grossQty: r['grossQty'] as string,
    tareQty: r['tareQty'] as string,
    unit: r['unit'],
    stable: r['stable'] === true,
    timestamp: r['timestamp'],
    inCalibration: r['inCalibration'] !== false,
    connected: r['connected'] !== false,
    overRange: r['overRange'] === true,
  };
}
