import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createHttpPrinterAdapter } from '../adapters/printer/http-adapter.js';
import type { PrinterPort } from '../adapters/printer/port.js';
import { createTicketService, type TicketService } from './ticket-service.js';
import { DEFAULT_LAYOUT, InvalidLayoutError, validateLayout } from './layout.js';
import type { CompletionSummary } from '../traceability/traceability.js';
import type { WeighingRecord } from '../session/weighing-session.js';

let db: Db;
let dummy: FastifyInstance;
let base: string;
let audit: AuditLog;
let printer: PrinterPort;
let tickets: TicketService;

const record = (over: Partial<WeighingRecord> = {}): WeighingRecord => ({
  recordId: 'r1',
  batchId: 'B-24187',
  componentId: 'DYE-4471-Y',
  dyestuffCode: 'DYE-4471',
  componentName: 'Remazol Yellow RGB',
  lotId: '2026-0387',
  containerId: 'C-12',
  targetQty: '94.0',
  toleranceQty: '0.5',
  actualQty: '94.2',
  tareQty: '214',
  unit: 'g',
  zone: 'ok',
  overridden: false,
  overrideBy: undefined,
  overrideReason: undefined,
  scaleId: 'SCALE-3KG',
  inCalibration: true,
  operatorId: 'OP-1',
  recordedAt: '2026-12-22T12:00:00Z',
  ...over,
});

const summary = (records: WeighingRecord[], allOk = true): CompletionSummary => ({
  batchId: 'B-24187',
  records,
  totalDispensedKg: '35.3904',
  allWithinTolerance: allOk,
  overriddenCount: records.filter((r) => r.overridden).length,
  completedAt: '2026-12-22T12:30:00Z',
});

const context = { orderId: 'SO-9931', machine: 'JET-04', shade: 'Teal 4C' };

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  base = `http://127.0.0.1:${String(address.port)}`;
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  printer = createHttpPrinterAdapter({ baseUrl: base });
  tickets = createTicketService(db, printer, {} as never, audit);
});

afterEach(async () => {
  await dummy.close();
  closeDatabase(db);
});

const faultPrinter = (faulted: boolean): Promise<unknown> =>
  dummy.inject({
    method: 'POST',
    url: '/api/scenario/faults/printer',
    payload: { faulted },
  });

describe('ticket assembly — FR-27', () => {
  it('carries batch context and one line per component', () => {
    const ticket = tickets.assemble(
      'B-24187',
      summary([record(), record({ componentId: 'AUX-0101', componentName: 'Sodium Sulphate' })]),
      context,
    );
    expect(ticket).toMatchObject({
      batchId: 'B-24187',
      orderId: 'SO-9931',
      machine: 'JET-04',
      shade: 'Teal 4C',
    });
    expect(ticket.lines).toHaveLength(2);
  });

  it('REPORTS the recorded verdict rather than recomputing it', () => {
    // An override-confirmed record is genuinely out of tolerance. Recomputing
    // would print a contradiction, or a falsehood against a changed tolerance.
    const ticket = tickets.assemble(
      'B-24187',
      summary([record({ zone: 'over', overridden: true, overrideBy: 'SUP-2' })], false),
      context,
    );
    expect(ticket.lines[0]?.verdict).toBe('OVERRIDDEN');
  });

  it('DERIVES the overall verdict — an override makes it false', () => {
    const clean = tickets.assemble('B-24187', summary([record()]), context);
    expect(clean.verdict).toBe('ALL WITHIN TOLERANCE');

    const overridden = tickets.assemble(
      'B-24187',
      summary([record({ overridden: true })], false),
      context,
    );
    // Printing ALL WITHIN TOLERANCE over an overridden component would be a
    // falsehood on a document that travels with the goods.
    expect(overridden.verdict).toBe('CONTAINS OVERRIDDEN COMPONENTS');
  });

  it('preserves exact decimals from the record', () => {
    const ticket = tickets.assemble(
      'B-24187',
      summary([record({ actualQty: '24.048', targetQty: '24.000', unit: 'kg' })]),
      context,
    );
    expect(ticket.lines[0]?.actualQty).toBe('24.048');
    expect(ticket.lines[0]?.targetQty).toBe('24.000');
  });

  it('carries lot and container for traceability', () => {
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    expect(ticket.lines[0]).toMatchObject({ lotId: '2026-0387', containerId: 'C-12' });
  });
});

describe('layout is configuration — NFR-14', () => {
  it('renders the default layout', () => {
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    const output = tickets.render(ticket);
    expect(output).toContain('BATCH');
    expect(output).toContain('B-24187');
    expect(output).toContain('Remazol Yellow RGB');
    expect(output).toContain('94.2 g');
  });

  it('CHANGES THE OUTPUT with no code change', () => {
    // The actual NFR-14 requirement. FCI will change this label, and it must not
    // be a release.
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    const defaultOutput = tickets.render(ticket);

    const customised = {
      ...DEFAULT_LAYOUT,
      header: [{ source: 'machine' as const, label: 'MASCHINE' }],
      lineColumns: [
        { source: 'code' as const, label: 'ARTIKEL', width: 12 },
        { source: 'actual' as const, label: 'MENGE', width: 10 },
      ],
      strings: { ...DEFAULT_LAYOUT.strings, withinTolerance: 'ALLE IN TOLERANZ' },
    };
    const customOutput = tickets.render(ticket, customised);

    expect(customOutput).toContain('MASCHINE');
    expect(customOutput).toContain('ARTIKEL');
    expect(customOutput).not.toContain('COMPONENT');
    expect(customOutput).not.toBe(defaultOutput);
  });

  it('REJECTS an invalid layout at LOAD, not at print time', () => {
    // A layout error discovered when the operator presses Print is a production
    // stoppage; discovered at startup it is a configuration fix.
    expect(() =>
      validateLayout({ ...DEFAULT_LAYOUT, widthChars: 5 }),
    ).toThrow(InvalidLayoutError);
  });

  it('rejects an unknown field source', () => {
    expect(() =>
      validateLayout({
        ...DEFAULT_LAYOUT,
        header: [{ source: 'inventedField' as never, label: 'X' }],
      }),
    ).toThrow(/unknown field source/);
  });

  it('rejects columns wider than the label', () => {
    expect(() =>
      validateLayout({
        ...DEFAULT_LAYOUT,
        lineColumns: [{ source: 'name', label: 'N', width: 200 }],
      }),
    ).toThrow(/exceeding/);
  });

  it('rejects a barcode template referencing an unknown field', () => {
    expect(() =>
      validateLayout({
        ...DEFAULT_LAYOUT,
        barcode: { payloadTemplate: '{nonsense}', symbology: 'CODE128' },
      }),
    ).toThrow(/unknown field/);
  });

  it('builds the barcode payload from the configured template', () => {
    // The prototype's barcode encodes NOTHING — 52 bars from a linear-congruential
    // generator, drawn for appearance. What it should carry is an open item, so it
    // is a configured template: answering the question later is a config change.
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    expect(ticket.barcodePayload).toBe('B-24187');
  });

  it('supports a richer barcode payload without code changes', () => {
    const service = createTicketService(db, printer, {} as never, audit, {
      ...DEFAULT_LAYOUT,
      barcode: { payloadTemplate: '{batchId}|{orderId}|{machine}', symbology: 'QR' },
    });
    const ticket = service.assemble('B-24187', summary([record()]), context);
    expect(ticket.barcodePayload).toBe('B-24187|SO-9931|JET-04');
  });

  it('externalises operator-facing strings for translation (NFR-11)', () => {
    const service = createTicketService(db, printer, {} as never, audit, {
      ...DEFAULT_LAYOUT,
      strings: { ...DEFAULT_LAYOUT.strings, withinTolerance: 'ALLE IN TOLERANZ' },
    });
    const ticket = service.assemble('B-24187', summary([record()]), context);
    expect(ticket.verdict).toBe('ALLE IN TOLERANZ');
  });
});

describe('printing — FR-27', () => {
  it('dispatches the ticket and captures the payload', async () => {
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    const outcome = await tickets.print(ticket, 'OP-1');
    expect(outcome.state).toBe('printed');

    const captured = await dummy.inject({
      method: 'GET',
      url: `/api/tickets/${ticket.ticketId}`,
    });
    const body = JSON.parse(captured.payload) as { jobs: { payload: string }[] };
    expect(body.jobs[0]?.payload).toContain('Remazol Yellow RGB');
  });

  it('sends EXACTLY what render produced — preview equals print', () => {
    // The comparison most likely to be skipped and most likely to drift. If the
    // preview and the print path diverge, the preview becomes a lie.
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    const preview = tickets.render(ticket);
    return tickets.print(ticket, 'OP-1').then(() => {
      expect(tickets.storedPayload(ticket.ticketId)).toBe(preview);
    });
  });

  it('audits a successful print', async () => {
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    await tickets.print(ticket, 'OP-1');
    expect(audit.all().map((e) => e.eventType)).toContain('TICKET_PRINTED');
  });

  it('reprints an IDENTICAL payload', async () => {
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    await tickets.print(ticket, 'OP-1');
    const original = tickets.storedPayload(ticket.ticketId);

    await tickets.reprint(ticket.ticketId, 'OP-1');
    const captured = await dummy.inject({
      method: 'GET',
      url: `/api/tickets/${ticket.ticketId}`,
    });
    const body = JSON.parse(captured.payload) as { jobs: { payload: string }[] };
    // Two different tickets for one batch is a traceability defect.
    expect(body.jobs).toHaveLength(2);
    expect(body.jobs[0]?.payload).toBe(body.jobs[1]?.payload);
    expect(body.jobs[1]?.payload).toBe(original);
  });

  it('re-sends the STORED payload, not a re-render', async () => {
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    await tickets.print(ticket, 'OP-1');
    const stored = tickets.storedPayload(ticket.ticketId);
    // Even if the layout changed between print and reprint, the reprint must
    // match the original document.
    await tickets.reprint(ticket.ticketId, 'OP-1');
    expect(tickets.storedPayload(ticket.ticketId)).toBe(stored);
  });

  it('reports an unknown ticket rather than throwing', async () => {
    expect(await tickets.reprint('T-NOPE', 'OP-1')).toMatchObject({
      state: 'failed',
      reason: 'UNKNOWN_TICKET',
    });
  });
});

describe('printer unavailable — FR-32', () => {
  it('QUEUES the ticket rather than failing the batch', async () => {
    await faultPrinter(true);
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    const outcome = await tickets.print(ticket, 'OP-1');

    expect(outcome.state).toBe('queued');
    expect(tickets.queuedCount()).toBe(1);
  });

  it('keeps the batch data path untouched by a printer fault', async () => {
    // The half of FR-32 that matters: a printer fault must not block production.
    await faultPrinter(true);
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    await tickets.print(ticket, 'OP-1');

    const batches = await dummy.inject({ method: 'GET', url: '/api/batches' });
    expect(batches.statusCode).toBe(200);
  });

  it('audits the failure', async () => {
    await faultPrinter(true);
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    await tickets.print(ticket, 'OP-1');
    expect(audit.all().map((e) => e.eventType)).toContain('TICKET_PRINT_FAILED');
  });

  it('prints the queued ticket once the printer recovers', async () => {
    await faultPrinter(true);
    const ticket = tickets.assemble('B-24187', summary([record()]), context);
    await tickets.print(ticket, 'OP-1');
    expect(tickets.queuedCount()).toBe(1);

    await faultPrinter(false);
    const outcome = await tickets.reprint(ticket.ticketId, 'OP-1');
    expect(outcome.state).toBe('printed');
    expect(tickets.queuedCount()).toBe(0);
  });

  it('survives a restart with a queued ticket', () => {
    const file = `/tmp/weighingms-ticket-${String(Date.now())}.sqlite`;
    const first = openDatabase({ file });
    migrate(first);
    const svc = createTicketService(first, printer, {} as never, createAuditLog(first));
    const ticket = svc.assemble('B-24187', summary([record()]), context);
    first
      .prepare(
        "INSERT INTO ticket (ticket_id, batch_id, payload, state, created_at) VALUES (?, 'B-24187', 'body', 'queued', '2026-12-22T12:00:00Z')",
      )
      .run(ticket.ticketId);
    closeDatabase(first);

    const second = openDatabase({ file });
    const reopened = createTicketService(second, printer, {} as never, createAuditLog(second));
    expect(reopened.queuedCount()).toBe(1);
    closeDatabase(second);
  });
});
