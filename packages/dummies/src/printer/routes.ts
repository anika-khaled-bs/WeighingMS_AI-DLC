import type { FastifyInstance } from 'fastify';
import { SimulatedPrinter } from './model.js';

/**
 * Dummy Printer.
 *
 * ⚠️  A TRAINING CONTRACT. The real printer, its language and the label content are
 * all unspecified.
 *
 * POST /api/tickets           accept a payload (Workbook Step 16)
 * GET  /api/tickets           every captured job
 * GET  /api/tickets/:ticketId jobs for one ticket, including reprints
 * GET  /api/printer/status    connected state
 */

const printer = new SimulatedPrinter();

export function getPrinter(): SimulatedPrinter {
  return printer;
}

export function resetPrinter(): void {
  printer.reset();
}

export function registerPrinterRoutes(app: FastifyInstance): void {
  app.get('/api/printer/status', () => ({
    device: 'printer',
    connected: printer.connected,
    queueDepth: printer.jobs().length,
  }));

  app.post<{ Body: { ticketId?: string; payload?: string } }>(
    '/api/tickets',
    (request, reply) => {
      const { ticketId, payload } = request.body;
      const outcome = printer.print(ticketId ?? '', payload ?? '');
      if (!outcome.ok) {
        const status = outcome.error === 'PRINTER_UNAVAILABLE' ? 503 : 400;
        return reply
          .code(status)
          .send({ error: outcome.error, message: outcome.message });
      }
      return reply.code(201).send(outcome.job);
    },
  );

  app.get('/api/tickets', () => ({ jobs: printer.jobs() }));

  app.get<{ Params: { ticketId: string } }>('/api/tickets/:ticketId', (request) => ({
    jobs: printer.jobsForTicket(request.params.ticketId),
  }));
}
