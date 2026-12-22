import type { ScannerPort, ScannerResult, RawScan } from './port.js';

/** The only module in the station that knows a scanner endpoint exists. */
export function createHttpScannerAdapter(options: {
  readonly baseUrl: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}): ScannerPort {
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 3_000;

  async function call<T>(
    path: string,
    init: RequestInit | undefined,
    parse: (body: unknown) => T | undefined,
  ): Promise<ScannerResult<T>> {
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
          kind: 'UNAVAILABLE',
          message: error instanceof Error ? error.message : 'network failure',
        },
      };
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      // 503 means the device is gone (FR-33); 4xx means the payload was bad. The
      // station must respond differently to each.
      const kind = response.status >= 500 ? 'UNAVAILABLE' : 'REJECTED';
      return {
        ok: false,
        failure: { kind, message: `scanner responded ${String(response.status)}` },
      };
    }
    const parsed = parse(await response.json());
    return parsed === undefined
      ? { ok: false, failure: { kind: 'REJECTED', message: 'unexpected response' } }
      : { ok: true, value: parsed };
  }

  return {
    async scan(payload: string) {
      return call(
        '/api/scanner/scan',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload }),
        },
        (body): RawScan | undefined => {
          const b = body as { payload?: unknown; timestamp?: unknown };
          return typeof b.payload === 'string' && typeof b.timestamp === 'number'
            ? { payload: b.payload, timestamp: b.timestamp }
            : undefined;
        },
      );
      // NOTE: the payload is never logged here. A badge id is an authentication
      // factor (`coding-standards.md`).
    },

    async status() {
      return call('/api/scanner/status', undefined, (body) => {
        const connected = (body as { connected?: unknown }).connected;
        return typeof connected === 'boolean' ? { connected } : undefined;
      });
    },
  };
}
