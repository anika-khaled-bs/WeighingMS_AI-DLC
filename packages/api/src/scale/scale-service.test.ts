import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { quantity } from '@weighingms/shared';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createSseScaleAdapter } from '../adapters/scale/sse-adapter.js';
import type { ScalePort } from '../adapters/scale/port.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createScaleService, type LiveReading, type ScaleService } from './scale-service.js';

let db: Db;
let dummy: FastifyInstance;
let baseUrl: string;
let port: ScalePort;
let audit: AuditLog;
let scales: ScaleService;

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  baseUrl = `http://127.0.0.1:${String(address.port)}`;
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  port = createSseScaleAdapter({ baseUrl, silenceTimeoutMs: 600 });
  scales = createScaleService(port, audit);
  await scales.loadRegistry();
});

afterEach(async () => {
  scales.stopWatching();
  await dummy.close();
  closeDatabase(db);
});

const faultScale = (faulted: boolean): Promise<unknown> =>
  dummy.inject({
    method: 'POST',
    url: '/api/scenario/faults/scale',
    payload: { faulted },
  });

const faultCalibration = (faulted: boolean): Promise<unknown> =>
  dummy.inject({
    method: 'POST',
    url: '/api/scenario/faults/calibration',
    payload: { faulted },
  });

const startPour = (scaleId: string, target: string, tol: string, mode = 'ok'): Promise<unknown> =>
  dummy.inject({
    method: 'POST',
    url: `/api/scales/${scaleId}/pour`,
    payload: { targetQty: target, toleranceQty: tol, mode },
  });

/** Collect readings until `count` arrive or the timeout elapses. */
function collect(scaleId: string, count: number, timeoutMs = 4000): Promise<LiveReading[]> {
  return new Promise((resolve) => {
    const seen: LiveReading[] = [];
    const timer = setTimeout(() => {
      resolve(seen);
    }, timeoutMs);
    scales.watch(scaleId, (live) => {
      seen.push(live);
      if (seen.length >= count) {
        clearTimeout(timer);
        resolve(seen);
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Bolt 013 — live weight stream
// ---------------------------------------------------------------------------

describe('live weight stream — FR-15, IR-10', () => {
  it('receives samples over SSE', async () => {
    await startPour('SCALE-3KG', '94.0', '0.5');
    const readings = await collect('SCALE-3KG', 10);
    expect(readings.length).toBeGreaterThanOrEqual(10);
    expect(readings[0]?.reading.scaleId).toBe('SCALE-3KG');
  });

  it('sustains at least 10 samples per second (IR-10)', async () => {
    await startPour('SCALE-3KG', '1240.0', '6.0');
    const readings = await collect('SCALE-3KG', 25);
    const first = readings[0];
    const last = readings[readings.length - 1];
    if (first === undefined || last === undefined) throw new Error('no readings');

    const elapsedMs = last.receivedAt - first.receivedAt;
    const hz = ((readings.length - 1) / elapsedMs) * 1000;
    expect(hz).toBeGreaterThanOrEqual(10);
  });

  it('MEASURES transport lag against the NFR-01 budget', async () => {
    // NFR-01 caps displayed lag at 200 ms end to end. At 10 Hz the sampling
    // interval alone is ~100 ms, leaving ~100 ms for transport and render.
    //
    // This asserts the TRANSPORT half only — device stamp to station receipt. The
    // render half belongs to bolt 043 and is not measured here, so this test does
    // NOT prove NFR-01 is met; it proves the transport is not the reason it would
    // be missed.
    await startPour('SCALE-3KG', '1240.0', '6.0');
    const readings = await collect('SCALE-3KG', 40);
    const lags = readings.map((r) => r.transportLagMs).sort((a, b) => a - b);
    const p95 = lags[Math.floor(lags.length * 0.95)] ?? 0;

    expect(p95).toBeLessThanOrEqual(100);
  });

  it('delivers weights as decimal strings, never JSON numbers', async () => {
    await startPour('SCALE-3KG', '94.0', '0.5');
    const readings = await collect('SCALE-3KG', 5);
    for (const r of readings) {
      expect(typeof r.reading.netQty).toBe('string');
      expect(r.reading.netQty).toMatch(/^-?\d+\.\d$/);
    }
  });

  it('is idle when nothing is being watched', () => {
    expect(scales.latest()).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Bolt 014 — tare and re-tare
// ---------------------------------------------------------------------------

describe('tare — FR-11', () => {
  it('zeroes the net reading against the current load', async () => {
    await dummy.inject({
      method: 'POST',
      url: '/api/scales/SCALE-3KG/load',
      payload: { grossQty: '214' },
    });
    const result = await scales.tare('SCALE-3KG', 'OP-1', false);
    expect(result).toMatchObject({ ok: true, tareQty: '214.0' });
  });

  it('audits a tare', async () => {
    await scales.tare('SCALE-3KG', 'OP-1', false);
    expect(audit.all().map((e) => e.eventType)).toContain('TARE_APPLIED');
  });

  it('audits a RE-tare distinctly, because it changes what was measured', async () => {
    await scales.tare('SCALE-3KG', 'OP-1', true);
    const types = audit.all().map((e) => e.eventType);
    expect(types).toContain('RE_TARE');
    expect(types).not.toContain('TARE_APPLIED');
  });

  it('refuses to tare a disconnected scale', async () => {
    await faultScale(true);
    const result = await scales.tare('SCALE-3KG', 'OP-1', false);
    expect(result.ok).toBe(false);
  });

  it('refuses to tare while the reading is moving', async () => {
    // Taring a moving value bakes the movement into the tare.
    await startPour('SCALE-3KG', '1240.0', '6.0');
    await new Promise((r) => setTimeout(r, 100));
    const result = await scales.tare('SCALE-3KG', 'OP-1', false);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('UNSTABLE');
  });
});

// ---------------------------------------------------------------------------
// Bolt 015 — calibration and the capability registry
// ---------------------------------------------------------------------------

describe('capability registry and routing — FR-12', () => {
  it('loads both configured scales with capacity and resolution', () => {
    const registry = scales.registry();
    expect(registry).toHaveLength(2);
    expect(registry.find((s) => s.scaleId === 'SCALE-3KG')).toMatchObject({
      label: '3 kg precision',
      capacityQty: '3000',
      unit: 'g',
    });
    expect(registry.find((s) => s.scaleId === 'SCALE-32KG')).toMatchObject({
      label: '32 kg floor',
      capacityQty: '32.000',
      unit: 'kg',
    });
  });

  it('routes a 94 g dyestuff to the precision scale', () => {
    const route = scales.routeComponent(quantity('94.0', 'g'), quantity('214', 'g'));
    expect(route).toMatchObject({ ok: true, scaleId: 'SCALE-3KG', label: '3 kg precision' });
  });

  it('routes a 24 kg salt to the floor scale', () => {
    const route = scales.routeComponent(quantity('24.000', 'kg'), quantity('1.850', 'kg'));
    expect(route).toMatchObject({ ok: true, scaleId: 'SCALE-32KG' });
  });

  it('switches the stream source, not just the label, between components', async () => {
    // Workbook Step 21. Asserting the label alone would pass even if the station
    // kept streaming from the wrong instrument — which looks plausible on screen.
    await startPour('SCALE-3KG', '94.0', '0.5');
    const gramReadings = await collect('SCALE-3KG', 3);
    expect(gramReadings[0]?.reading.scaleId).toBe('SCALE-3KG');
    expect(gramReadings[0]?.reading.unit).toBe('g');

    scales.stopWatching();
    await startPour('SCALE-32KG', '24.000', '0.120');
    const kiloReadings = await collect('SCALE-32KG', 3);
    expect(kiloReadings[0]?.reading.scaleId).toBe('SCALE-32KG');
    expect(kiloReadings[0]?.reading.unit).toBe('kg');
  });

  it('reports no suitable scale rather than guessing', () => {
    const route = scales.routeComponent(quantity('50000.0', 'g'), quantity('0', 'g'));
    expect(route).toMatchObject({ ok: false, reason: 'NO_SUITABLE_SCALE' });
  });
});

describe('calibration — FR-14', () => {
  it('blocks weighing on an uncalibrated scale', async () => {
    await faultCalibration(true);
    await collect('SCALE-3KG', 3);
    expect(scales.blockingReason('SCALE-3KG')).toMatchObject({
      kind: 'SCALE_UNCALIBRATED',
    });
  });

  it('distinguishes uncalibrated from disconnected', async () => {
    // Different operator actions: one calls a technician, the other checks a cable.
    await faultCalibration(true);
    await collect('SCALE-3KG', 3);
    const block = scales.blockingReason('SCALE-3KG');
    expect(block?.kind).toBe('SCALE_UNCALIBRATED');
    expect(scales.health('SCALE-3KG').link).toBe('connected');
  });

  it('reports calibration state in health', async () => {
    await faultCalibration(true);
    await collect('SCALE-3KG', 3);
    expect(scales.health('SCALE-3KG').inCalibration).toBe(false);
  });

  it('does not block once calibration is restored', async () => {
    await faultCalibration(true);
    await collect('SCALE-3KG', 3);
    await faultCalibration(false);
    await collect('SCALE-3KG', 8);
    expect(scales.blockingReason('SCALE-3KG')?.kind).not.toBe('SCALE_UNCALIBRATED');
  });
});

// ---------------------------------------------------------------------------
// Bolt 016 — scale unavailable
// ---------------------------------------------------------------------------

describe('scale unavailable — FR-30', () => {
  it('DISCARDS the last value rather than leaving it on screen', async () => {
    // The most dangerous failure in the product. A stale number on a large,
    // confident readout is worse than no number, because the operator trusts it.
    await startPour('SCALE-3KG', '94.0', '0.5');
    await collect('SCALE-3KG', 5);
    expect(scales.latest()).toBeDefined();

    await faultScale(true);
    await new Promise((r) => setTimeout(r, 1200));

    expect(scales.latest()).toBeUndefined();
  });

  it('detects silence and reports disconnected', async () => {
    await collect('SCALE-3KG', 3);
    await faultScale(true);
    await new Promise((r) => setTimeout(r, 1200));
    expect(scales.health('SCALE-3KG').link).toBe('disconnected');
  });

  it('refuses confirmation when the scale is unavailable', async () => {
    await collect('SCALE-3KG', 3);
    await faultScale(true);
    await new Promise((r) => setTimeout(r, 1200));
    expect(scales.blockingReason('SCALE-3KG')).toMatchObject({
      kind: 'SCALE_DISCONNECTED',
    });
  });

  it('audits the device becoming unavailable exactly once', async () => {
    await collect('SCALE-3KG', 3);
    await faultScale(true);
    await new Promise((r) => setTimeout(r, 1500));
    const events = audit.all().filter((e) => e.eventType === 'DEVICE_UNAVAILABLE');
    expect(events).toHaveLength(1);
    expect(events[0]?.subject).toBe('SCALE-3KG');
  });

  it('fails closed before any reading has arrived', () => {
    // No reading at all means the station cannot see a weight, so it must not
    // permit a record claiming a measurement it does not have.
    expect(scales.blockingReason('SCALE-3KG')).toMatchObject({
      kind: 'SCALE_DISCONNECTED',
    });
  });

  it('does not audit the weight stream', async () => {
    await startPour('SCALE-3KG', '1240.0', '6.0');
    await collect('SCALE-3KG', 30);
    // 30 samples, zero audit events. At 20 Hz, auditing samples would produce
    // ~36,000 events per batch and bury everything that matters.
    expect(audit.count()).toBe(0);
  });
});

describe('blocking reasons are distinct', () => {
  it('reports over-range separately', async () => {
    await dummy.inject({
      method: 'POST',
      url: '/api/scales/SCALE-3KG/load',
      payload: { grossQty: '3500' },
    });
    await collect('SCALE-3KG', 8);
    expect(scales.blockingReason('SCALE-3KG')).toMatchObject({
      kind: 'SCALE_OVER_RANGE',
    });
  });

  it('reports unstable while pouring', async () => {
    await startPour('SCALE-3KG', '1240.0', '6.0');
    await collect('SCALE-3KG', 3);
    expect(scales.blockingReason('SCALE-3KG')).toMatchObject({ kind: 'SCALE_UNSTABLE' });
  });

  it('reports nothing blocking once settled and calibrated', async () => {
    await dummy.inject({
      method: 'POST',
      url: '/api/scales/SCALE-3KG/load',
      payload: { grossQty: '94.2' },
    });
    await collect('SCALE-3KG', 10);
    expect(scales.blockingReason('SCALE-3KG')).toBeUndefined();
  });
});
