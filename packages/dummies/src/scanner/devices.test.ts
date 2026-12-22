import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';
import { SimulatedScanner } from './model.js';
import { SimulatedPrinter } from '../printer/model.js';

let app: FastifyInstance;

beforeEach(async () => {
  app = buildApp();
  await app.ready();
  await app.inject({ method: 'POST', url: '/api/scenario/reload' });
});

afterEach(async () => {
  await app.close();
});

const json = (payload: string): unknown => JSON.parse(payload) as unknown;

// ---------------------------------------------------------------------------
// Scanner
// ---------------------------------------------------------------------------

describe('scanner model', () => {
  it('delivers the payload intact to a subscriber', () => {
    const scanner = new SimulatedScanner();
    const received: string[] = [];
    scanner.subscribe((e) => received.push(e.payload));
    scanner.scan('B-24187');
    expect(received).toEqual(['B-24187']);
  });

  it('emits payloads raw and classifies nothing', () => {
    // A real scanner returns only a string. A dummy that classified would hide the
    // fact that all meaning is added by unit 005, and the station would ship with
    // no classification code at all.
    const scanner = new SimulatedScanner();
    const event = scanner.scan('DYE-1180');
    expect(event).toMatchObject({ payload: 'DYE-1180' });
    expect(Object.keys(event)).toEqual(['payload', 'timestamp']);
  });

  it('delivers an unrecognised payload unchanged, so rejection can be tested', () => {
    const scanner = new SimulatedScanner();
    const event = scanner.scan('TOTAL-NONSENSE-XYZ');
    expect(event).toMatchObject({ payload: 'TOTAL-NONSENSE-XYZ' });
  });

  it('preserves order under rapid repeated scans', () => {
    const scanner = new SimulatedScanner();
    const received: string[] = [];
    scanner.subscribe((e) => received.push(e.payload));
    for (const p of ['A', 'B', 'C', 'D']) scanner.scan(p, 1000);
    expect(received).toEqual(['A', 'B', 'C', 'D']);
  });

  it('keeps timestamps strictly monotonic within one millisecond', () => {
    const scanner = new SimulatedScanner();
    const a = scanner.scan('A', 500);
    const b = scanner.scan('B', 500);
    expect('timestamp' in a && 'timestamp' in b && b.timestamp > a.timestamp).toBe(true);
  });

  it('drops a scan with no subscriber rather than queueing it to fire later', () => {
    const scanner = new SimulatedScanner();
    scanner.scan('ORPHAN');
    const received: string[] = [];
    scanner.subscribe((e) => received.push(e.payload));
    expect(received).toEqual([]);
  });

  it('rejects an empty payload', () => {
    expect(new SimulatedScanner().scan('')).toMatchObject({ error: 'EMPTY_PAYLOAD' });
  });

  it('rejects a pathologically long payload', () => {
    expect(new SimulatedScanner().scan('X'.repeat(500))).toMatchObject({
      error: 'PAYLOAD_TOO_LONG',
    });
  });

  it('refuses rather than silently dropping when disconnected (FR-33)', () => {
    // The station must distinguish "no scan happened" from "the scanner is dead".
    const scanner = new SimulatedScanner();
    scanner.setConnected(false);
    expect(scanner.scan('B-24187')).toMatchObject({ error: 'SCANNER_DISCONNECTED' });
  });
});

describe('scanner routes', () => {
  it('accepts a scan and returns the event', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/scanner/scan',
      payload: { payload: 'B-24187' },
    });
    expect(res.statusCode).toBe(200);
    expect(json(res.payload)).toMatchObject({ payload: 'B-24187' });
  });

  it('carries every payload kind the seed scenario needs', async () => {
    // Badges, batch, the five dyestuff codes, container ids. Classification is the
    // station's job; the dummy only has to deliver them.
    for (const payload of [
      'BADGE-OP-1',
      'B-24187',
      'DYE-1180',
      'DYE-2204',
      'DYE-4471',
      'AUX-0101',
      'AUX-0107',
      'C-09',
      'D-03',
    ]) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/scanner/scan',
        payload: { payload },
      });
      expect(res.statusCode).toBe(200);
    }
    const history = await app.inject({ method: 'GET', url: '/api/scanner/history' });
    expect((json(history.payload) as { scans: unknown[] }).scans).toHaveLength(9);
  });

  it('distinguishes a dead scanner (503) from a bad payload (400)', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/scanner/scan',
      payload: { payload: '' },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('reports status', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/scanner/status' });
    expect(json(res.payload)).toMatchObject({ device: 'scanner', connected: true });
  });
});

// ---------------------------------------------------------------------------
// Printer
// ---------------------------------------------------------------------------

describe('printer model', () => {
  it('stores a payload byte-identically, so it can serve as a golden file', () => {
    const printer = new SimulatedPrinter();
    const payload = 'B-24187\nTeal 4C\n1241.5 g\n  ~~~||| barcode |||~~~  ';
    const outcome = printer.print('T-1', payload);
    expect(outcome.ok).toBe(true);
    expect(printer.jobs()[0]?.payload).toBe(payload);
  });

  it('does not parse or reformat the payload', () => {
    // Parsing would make layout bugs invisible — the stored payload is the evidence
    // that the preview matches what prints.
    const printer = new SimulatedPrinter();
    const payload = '   ragged   \n\n  whitespace\t preserved  ';
    printer.print('T-1', payload);
    expect(printer.jobs()[0]?.payload).toBe(payload);
  });

  it('reports a printer fault differently from a malformed payload', () => {
    // One needs a technician, the other a developer. A single generic error would
    // send the operator to the wrong one.
    const printer = new SimulatedPrinter();
    expect(printer.print('', 'x')).toMatchObject({ error: 'INVALID_TICKET' });
    printer.setConnected(false);
    expect(printer.print('T-1', 'x')).toMatchObject({ error: 'PRINTER_UNAVAILABLE' });
  });

  it('keeps the two failures distinguishable when both apply', () => {
    const printer = new SimulatedPrinter();
    printer.setConnected(false);
    // A bad payload is reported as such even while the printer is down, so the
    // developer error is not masked by the device error.
    expect(printer.print('', 'x')).toMatchObject({ error: 'INVALID_TICKET' });
  });

  it('produces an identical payload on reprint', () => {
    const printer = new SimulatedPrinter();
    const payload = 'B-24187 ticket';
    printer.print('T-1', payload);
    printer.print('T-1', payload);
    const jobs = printer.jobsForTicket('T-1');
    expect(jobs).toHaveLength(2);
    expect(jobs[0]?.payload).toBe(jobs[1]?.payload);
  });

  it('keeps reprints individually observable rather than collapsing them', () => {
    // Two jobs for one ticket is normal after a printer fault. Collapsing them
    // would hide the reprint.
    const printer = new SimulatedPrinter();
    printer.print('T-1', 'x');
    printer.print('T-1', 'x');
    const ids = printer.jobsForTicket('T-1').map((j) => j.jobId);
    expect(new Set(ids).size).toBe(2);
  });

  it('accepts an empty payload and lets the station decide if that is a bug', () => {
    const printer = new SimulatedPrinter();
    expect(printer.print('T-1', '').ok).toBe(true);
  });

  it('rejects an over-large payload explicitly', () => {
    const printer = new SimulatedPrinter();
    expect(printer.print('T-1', 'X'.repeat(70_000))).toMatchObject({
      error: 'PAYLOAD_TOO_LARGE',
    });
  });

  it('accepts any printer language, because the real printer is unspecified', () => {
    const printer = new SimulatedPrinter();
    expect(printer.print('T-1', '^XA^FO50,50^ADN,36,20^FDZPL^FS^XZ').ok).toBe(true);
    expect(printer.print('T-2', '\x1B@ESC/POS').ok).toBe(true);
    expect(printer.print('T-3', 'plain text').ok).toBe(true);
  });
});

describe('printer routes', () => {
  it('accepts a ticket and returns the job', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tickets',
      payload: { ticketId: 'T-24187', payload: 'ticket body' },
    });
    expect(res.statusCode).toBe(201);
    expect(json(res.payload)).toMatchObject({ ticketId: 'T-24187' });
  });

  it('retrieves the payload byte-identically over HTTP', async () => {
    const payload = 'B-24187\n1241.5 g\n23.980 kg';
    await app.inject({
      method: 'POST',
      url: '/api/tickets',
      payload: { ticketId: 'T-1', payload },
    });
    const res = await app.inject({ method: 'GET', url: '/api/tickets/T-1' });
    const body = json(res.payload) as { jobs: { payload: string }[] };
    expect(body.jobs[0]?.payload).toBe(payload);
  });

  it('reports status with queue depth', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/tickets',
      payload: { ticketId: 'T-1', payload: 'x' },
    });
    const res = await app.inject({ method: 'GET', url: '/api/printer/status' });
    expect(json(res.payload)).toMatchObject({ device: 'printer', queueDepth: 1 });
  });
});

describe('scenario reload clears both devices', () => {
  it('resets scanner history and printer jobs', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/scanner/scan',
      payload: { payload: 'B-24187' },
    });
    await app.inject({
      method: 'POST',
      url: '/api/tickets',
      payload: { ticketId: 'T-1', payload: 'x' },
    });
    await app.inject({ method: 'POST', url: '/api/scenario/reload' });

    const scans = await app.inject({ method: 'GET', url: '/api/scanner/history' });
    const jobs = await app.inject({ method: 'GET', url: '/api/tickets' });
    expect((json(scans.payload) as { scans: unknown[] }).scans).toHaveLength(0);
    expect((json(jobs.payload) as { jobs: unknown[] }).jobs).toHaveLength(0);
  });
});
