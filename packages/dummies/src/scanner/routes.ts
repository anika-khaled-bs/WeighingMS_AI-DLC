import type { FastifyInstance } from 'fastify';
import { SimulatedScanner, type ScanEvent } from './model.js';

/**
 * Dummy Scanner.
 *
 * ⚠️  A TRAINING CONTRACT. The real scanner's symbology, prefix/suffix framing and
 * label formats are unknown (brief pin Q18 family).
 *
 * POST /api/scanner/scan      trigger a scan
 * GET  /api/scanner/status    connected state
 * GET  /api/scanner/stream    SSE of scan events
 *
 * Payloads are emitted RAW. Classification is the station's job (unit 005).
 */

const scanner = new SimulatedScanner();

export function getScanner(): SimulatedScanner {
  return scanner;
}

export function resetScanner(): void {
  scanner.reset();
}

export function registerScannerRoutes(app: FastifyInstance): void {
  app.get('/api/scanner/status', () => ({
    device: 'scanner',
    connected: scanner.connected,
  }));

  app.post<{ Body: { payload?: string } }>('/api/scanner/scan', (request, reply) => {
    const payload = request.body.payload;
    if (typeof payload !== 'string') {
      return reply
        .code(400)
        .send({ error: 'INVALID_SCAN', message: 'payload must be a string' });
    }

    const result = scanner.scan(payload);
    if ('error' in result) {
      // A dead scanner is 503, a bad payload is 400. The station must respond
      // differently to each (FR-33 vs a rejected scan).
      const status = result.error === 'SCANNER_DISCONNECTED' ? 503 : 400;
      return reply.code(status).send({ error: result.error });
    }
    // NOTE: the payload is deliberately absent from any log line. A badge id is an
    // authentication factor (`coding-standards.md`).
    return reply.send(result);
  });

  app.get('/api/scanner/history', () => ({ scans: scanner.history() }));

  app.get('/api/scanner/stream', (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });

    const unsubscribe = scanner.subscribe((event: ScanEvent) => {
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    request.raw.on('close', unsubscribe);
    request.raw.on('error', unsubscribe);

    return reply;
  });
}
