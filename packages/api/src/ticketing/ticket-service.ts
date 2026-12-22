import { randomUUID } from 'node:crypto';
import type { Db } from '../db/connection.js';
import type { AuditLog } from '../audit/audit-log.js';
import type { CompletionSummary, TraceabilityService } from '../traceability/traceability.js';
import type { WeighingRecord } from '../session/weighing-session.js';
import { DEFAULT_LAYOUT, validateLayout, type TicketLayout } from './layout.js';
import type { PrinterPort } from '../adapters/printer/port.js';

/**
 * Ticketing and printing — FR-27, FR-32, NFR-14.
 *
 * The ticket is the **physical record that accompanies the container to the dyeing
 * machine**. It must say what actually happened.
 *
 * ⚠️  **Printing is OFF THE CRITICAL PATH (FR-32).** The independence is
 * structural: completion and the OrgaTEX posting do not await a print result, so a
 * printer fault cannot block production even if the print path hangs. A try/catch
 * around a synchronous print would not satisfy this.
 */

export interface TicketLine {
  readonly name: string;
  readonly code: string;
  readonly lotId: string;
  readonly containerId: string;
  readonly targetQty: string;
  readonly actualQty: string;
  readonly unit: string;
  readonly verdict: string;
}

export interface Ticket {
  readonly ticketId: string;
  readonly batchId: string;
  readonly orderId: string;
  readonly machine: string;
  readonly shade: string;
  readonly operatorId: string;
  readonly completedAt: string;
  readonly lines: readonly TicketLine[];
  readonly totalDispensedKg: string;
  readonly verdict: string;
  readonly barcodePayload: string;
}

export type PrintState = 'printed' | 'queued' | 'failed';

export interface PrintOutcome {
  readonly state: PrintState;
  readonly ticketId: string;
  readonly reason?: string;
}

export interface TicketContext {
  readonly orderId: string;
  readonly machine: string;
  readonly shade: string;
}

export interface TicketService {
  assemble(
    batchId: string,
    summary: CompletionSummary,
    context: TicketContext,
  ): Ticket;
  render(ticket: Ticket, layout?: TicketLayout): string;
  print(ticket: Ticket, operatorId: string): Promise<PrintOutcome>;
  /** Re-dispatch a queued or previously printed ticket. */
  reprint(ticketId: string, operatorId: string): Promise<PrintOutcome>;
  queuedCount(): number;
  storedPayload(ticketId: string): string | undefined;
}

interface TicketRow {
  readonly ticket_id: string;
  readonly batch_id: string;
  readonly payload: string;
  readonly state: string;
}

export function createTicketService(
  db: Db,
  printer: PrinterPort,
  trace: TraceabilityService,
  audit: AuditLog,
  layout: TicketLayout = DEFAULT_LAYOUT,
): TicketService {
  // Validated at construction, so a bad layout is a startup failure rather than a
  // production stoppage when the operator presses Print.
  validateLayout(layout);
  void trace;

  db.exec(`
    CREATE TABLE IF NOT EXISTS ticket (
      ticket_id    TEXT PRIMARY KEY,
      batch_id     TEXT NOT NULL,
      payload      TEXT NOT NULL,
      state        TEXT NOT NULL CHECK (state IN ('printed','queued','failed')),
      created_at   TEXT NOT NULL,
      attempts     INTEGER NOT NULL DEFAULT 0,
      last_error   TEXT
    ) STRICT;
  `);

  const insertTicket = db.prepare<[string, string, string, string, string], unknown>(
    'INSERT INTO ticket (ticket_id, batch_id, payload, state, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (ticket_id) DO NOTHING',
  );
  const setState = db.prepare<[string, string | null, string], unknown>(
    'UPDATE ticket SET state = ?, last_error = ?, attempts = attempts + 1 WHERE ticket_id = ?',
  );
  const byId = db.prepare<[string], TicketRow>('SELECT * FROM ticket WHERE ticket_id = ?');
  const countQueued = db.prepare<[], { n: number }>(
    "SELECT COUNT(*) AS n FROM ticket WHERE state IN ('queued','failed')",
  );

  function lineVerdict(record: WeighingRecord): string {
    // Reports the RECORDED verdict. Never recomputed: an override-confirmed
    // record is out of tolerance, and recomputation would print a contradiction
    // or a falsehood against a changed tolerance (ADR-7).
    return record.overridden
      ? (layout.strings['lineVerdictOverridden'] ?? 'OVERRIDDEN')
      : (layout.strings['lineVerdictOk'] ?? 'OK');
  }

  function barcodeFor(ticket: Omit<Ticket, 'barcodePayload' | 'ticketId'>): string {
    return layout.barcode.payloadTemplate.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const value: unknown = (ticket as unknown as Record<string, unknown>)[name];
      return typeof value === 'string' ? value : '';
    });
  }

  async function dispatch(
    ticketId: string,
    payload: string,
    batchId: string,
    operatorId: string,
  ): Promise<PrintOutcome> {
    insertTicket.run(ticketId, batchId, payload, 'queued', new Date().toISOString());

    const result = await printer.print(ticketId, payload);
    if (result.ok) {
      setState.run('printed', null, ticketId);
      audit.append({
        eventType: 'TICKET_PRINTED',
        actorId: operatorId,
        batchId,
        subject: ticketId,
      });
      return { state: 'printed', ticketId };
    }

    // The batch is already complete and already posted. A printer fault leaves the
    // ticket queued, not the production line stopped.
    setState.run('queued', result.failure.message, ticketId);
    audit.append({
      eventType: 'TICKET_PRINT_FAILED',
      actorId: operatorId,
      batchId,
      subject: ticketId,
      detail: { reason: result.failure.kind, message: result.failure.message },
    });
    return { state: 'queued', ticketId, reason: result.failure.kind };
  }

  return {
    assemble(batchId, summary, context): Ticket {
      const lines = summary.records.map(
        (r): TicketLine => ({
          name: r.componentName,
          code: r.dyestuffCode,
          lotId: r.lotId,
          containerId: r.containerId,
          targetQty: r.targetQty,
          actualQty: r.actualQty,
          unit: r.unit,
          verdict: lineVerdict(r),
        }),
      );

      const draft = {
        batchId,
        orderId: context.orderId,
        machine: context.machine,
        shade: context.shade,
        operatorId: summary.records[0]?.operatorId ?? '',
        completedAt: summary.completedAt,
        lines,
        totalDispensedKg: summary.totalDispensedKg,
        // DERIVED from the records, never asserted. An overridden component makes
        // "ALL WITHIN TOLERANCE" a falsehood on a document that travels with the
        // goods.
        verdict: summary.allWithinTolerance
          ? (layout.strings['withinTolerance'] ?? 'ALL WITHIN TOLERANCE')
          : (layout.strings['notWithinTolerance'] ?? 'CONTAINS OVERRIDDEN COMPONENTS'),
      };

      return {
        ...draft,
        ticketId: `T-${batchId}-${randomUUID().slice(0, 8)}`,
        barcodePayload: barcodeFor(draft),
      };
    },

    render(ticket, override): string {
      const stringField = (line: TicketLine, key: string): string => {
        const value: unknown = (line as unknown as Record<string, unknown>)[key];
        return typeof value === 'string' ? value : '';
      };

      const l = override ?? layout;
      const pad = (text: string, width: number): string =>
        text.length > width ? `${text.slice(0, width - 1)}…` : text.padEnd(width);

      const field = (source: string): string => {
        switch (source) {
          case 'totalDispensed':
            return `${ticket.totalDispensedKg} kg`;
          case 'verdict':
            return ticket.verdict;
          case 'barcode':
            return ticket.barcodePayload;
          default: {
            // Narrowed to a string rather than coerced: a non-string field would
            // otherwise stringify as "[object Object]" onto a printed label.
            const value: unknown = (ticket as unknown as Record<string, unknown>)[source];
            return typeof value === 'string' ? value : '';
          }
        }
      };

      const rule = '-'.repeat(l.widthChars);
      const out: string[] = [];

      for (const f of l.header) out.push(`${f.label.padEnd(12)}${field(f.source)}`);
      out.push(rule);
      out.push(l.lineColumns.map((c) => pad(c.label, c.width)).join(' '));

      for (const line of ticket.lines) {
        out.push(
          l.lineColumns
            .map((c) => {
              const raw =
                c.source === 'target'
                  ? `${line.targetQty} ${line.unit}`
                  : c.source === 'actual'
                    ? `${line.actualQty} ${line.unit}`
                    : stringField(line, c.source);
              return pad(raw, c.width);
            })
            .join(' '),
        );
      }

      out.push(rule);
      for (const f of l.footer) out.push(`${f.label.padEnd(12)}${field(f.source)}`);
      out.push(`[${l.barcode.symbology}] ${ticket.barcodePayload}`);

      return out.join('\n');
    },

    async print(ticket, operatorId): Promise<PrintOutcome> {
      const payload = this.render(ticket);
      return dispatch(ticket.ticketId, payload, ticket.batchId, operatorId);
    },

    async reprint(ticketId, operatorId): Promise<PrintOutcome> {
      const row = byId.get(ticketId);
      if (row === undefined) {
        return { state: 'failed', ticketId, reason: 'UNKNOWN_TICKET' };
      }
      // The stored payload is re-sent verbatim. Re-rendering could produce a
      // different document if the layout changed in between, and two different
      // tickets for one batch is a traceability defect.
      return dispatch(ticketId, row.payload, row.batch_id, operatorId);
    },

    queuedCount(): number {
      return countQueued.get()?.n ?? 0;
    },

    storedPayload(ticketId: string): string | undefined {
      return byId.get(ticketId)?.payload;
    },
  };
}
