import type { PrinterPort, PrinterResult } from './port.js';

/** The only module in the station that knows a printer endpoint exists. */
export function createHttpPrinterAdapter(options: {
  readonly baseUrl: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}): PrinterPort {
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5_000;

  return {
    async print(ticketId: string, payload: string): Promise<PrinterResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
      let response: Response;
      try {
        response = await doFetch(`${options.baseUrl}/api/tickets`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketId, payload }),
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
        // A printer fault needs a technician; a malformed payload needs a
        // developer. One generic error would send the operator to the wrong one.
        const kind = response.status >= 500 ? 'UNAVAILABLE' : 'REJECTED';
        return {
          ok: false,
          failure: { kind, message: `printer responded ${String(response.status)}` },
        };
      }

      const body = (await response.json()) as { jobId?: unknown };
      return typeof body.jobId === 'string'
        ? { ok: true, jobId: body.jobId }
        : { ok: false, failure: { kind: 'REJECTED', message: 'no job id returned' } };
    },

    async status() {
      try {
        const response = await doFetch(`${options.baseUrl}/api/printer/status`);
        const body = (await response.json()) as { connected?: unknown; queueDepth?: unknown };
        return {
          connected: body.connected === true,
          queueDepth: typeof body.queueDepth === 'number' ? body.queueDepth : 0,
        };
      } catch {
        return { connected: false, queueDepth: 0 };
      }
    },
  };
}
