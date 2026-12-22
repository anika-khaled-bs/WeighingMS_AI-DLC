import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';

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

const fault = (target: string, faulted = true): Promise<unknown> =>
  app.inject({
    method: 'POST',
    url: `/api/scenario/faults/${target}`,
    payload: { faulted },
  });

describe('seed scenario', () => {
  it('serves batch B-24187 with all five components at their documented values', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    const body = json(res.payload) as {
      components: { name: string; targetQty: string; toleranceQty: string; unit: string }[];
    };
    expect(body.components).toEqual([
      expect.objectContaining({ name: 'Remazol Brill. Blue RSPL', targetQty: '1240.0', toleranceQty: '6.0', unit: 'g' }),
      expect.objectContaining({ name: 'Remazol Red RB', targetQty: '386.0', toleranceQty: '2.0', unit: 'g' }),
      expect.objectContaining({ name: 'Remazol Yellow RGB', targetQty: '94.0', toleranceQty: '0.5', unit: 'g' }),
      expect.objectContaining({ name: 'Sodium Sulphate', targetQty: '24.000', toleranceQty: '0.120', unit: 'kg' }),
      expect.objectContaining({ name: 'Soda Ash', targetQty: '9.600', toleranceQty: '0.048', unit: 'kg' }),
    ]);
  });

  it('carries lots, containers and tares for the traceability set', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    const body = json(res.payload) as {
      components: { lotId: string; containerId: string; tareQty: string }[];
    };
    expect(body.components.map((c) => c.lotId)).toEqual([
      '2026-0341',
      '2026-0298',
      '2026-0387',
      '2026-0112',
      '2026-0155',
    ]);
    expect(body.components.map((c) => c.containerId)).toEqual([
      'C-09',
      'C-11',
      'C-12',
      'D-03',
      'D-05',
    ]);
    // 214 g for the dye containers, 1.850 kg for the floor-scale drums.
    expect(body.components.map((c) => c.tareQty)).toEqual([
      '214',
      '214',
      '214',
      '1.850',
      '1.850',
    ]);
  });

  it('exposes the whole scenario in one call for Step 17 evidence', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/scenario' });
    const body = json(res.payload) as {
      batches: unknown[];
      scales: unknown[];
      faults: Record<string, boolean>;
    };
    expect(body.batches).toHaveLength(4);
    expect(body.scales).toHaveLength(2);
    expect(Object.values(body.faults).every((v) => v === false)).toBe(true);
  });
});

describe('fault injection', () => {
  it('rejects an unknown fault target', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/scenario/faults/teleporter',
      payload: { faulted: true },
    });
    expect(res.statusCode).toBe(400);
  });

  it('FR-31 — a faulted OrgaTEX looks unreachable, not merely unhelpful', async () => {
    await fault('orgatex');
    const res = await app.inject({ method: 'GET', url: '/api/batches' });
    // 503 so the station's adapter falls back to cache and queues for sync on the
    // strength of the transport failure alone.
    expect(res.statusCode).toBe(503);
    expect(json(res.payload)).toMatchObject({ error: 'ORGATEX_UNAVAILABLE' });
  });

  it('FR-30 — a faulted scale stops emitting and reports disconnected', async () => {
    await fault('scale');
    const res = await app.inject({ method: 'GET', url: '/api/scales/SCALE-3KG/status' });
    expect(json(res.payload)).toMatchObject({ connected: false });
  });

  it('FR-33 — a faulted scanner refuses a scan with 503', async () => {
    await fault('scanner');
    const res = await app.inject({
      method: 'POST',
      url: '/api/scanner/scan',
      payload: { payload: 'B-24187' },
    });
    expect(res.statusCode).toBe(503);
    expect(json(res.payload)).toMatchObject({ error: 'SCANNER_DISCONNECTED' });
  });

  it('FR-32 — a faulted printer refuses, but nothing else is affected', async () => {
    await fault('printer');
    const print = await app.inject({
      method: 'POST',
      url: '/api/tickets',
      payload: { ticketId: 'T-1', payload: 'x' },
    });
    expect(print.statusCode).toBe(503);

    // The critical half of FR-32: the batch data path is untouched by a printer
    // fault, so a batch can still complete and post.
    const batches = await app.inject({ method: 'GET', url: '/api/batches' });
    expect(batches.statusCode).toBe(200);
  });

  it('FR-14 — calibration is a separate switch from disconnection', async () => {
    // Two different operator actions. A single switch would make them
    // indistinguishable in testing.
    await fault('calibration');
    const res = await app.inject({ method: 'GET', url: '/api/scales/SCALE-3KG/status' });
    expect(json(res.payload)).toMatchObject({ inCalibration: false, connected: true });
  });

  it('applies two simultaneous faults without either masking the other', async () => {
    await fault('scanner');
    await fault('printer');
    const scan = await app.inject({
      method: 'POST',
      url: '/api/scanner/scan',
      payload: { payload: 'X' },
    });
    const print = await app.inject({
      method: 'POST',
      url: '/api/tickets',
      payload: { ticketId: 'T-1', payload: 'x' },
    });
    expect(scan.statusCode).toBe(503);
    expect(print.statusCode).toBe(503);
    // And the scale, unfaulted, still works.
    const scale = await app.inject({ method: 'GET', url: '/api/scales/SCALE-3KG/status' });
    expect(json(scale.payload)).toMatchObject({ connected: true });
  });

  it('recovers when a fault is cleared, without a restart', async () => {
    await fault('scanner');
    await fault('scanner', false);
    const res = await app.inject({
      method: 'POST',
      url: '/api/scanner/scan',
      payload: { payload: 'B-24187' },
    });
    expect(res.statusCode).toBe(200);
  });

  it('reports the current fault state', async () => {
    await fault('scale');
    const res = await app.inject({ method: 'GET', url: '/api/scenario/faults' });
    expect(json(res.payload)).toMatchObject({
      faults: { scale: true, scanner: false, printer: false, orgatex: false },
    });
  });
});

describe('repeatability', () => {
  it('clears every fault on reload', async () => {
    await fault('scale');
    await fault('orgatex');
    await fault('calibration');
    await app.inject({ method: 'POST', url: '/api/scenario/reload' });

    const res = await app.inject({ method: 'GET', url: '/api/scenario/faults' });
    const body = json(res.payload) as { faults: Record<string, boolean> };
    expect(Object.values(body.faults).every((v) => v === false)).toBe(true);

    // And the devices themselves are actually back, not merely flagged clear.
    const batches = await app.inject({ method: 'GET', url: '/api/batches' });
    const scale = await app.inject({ method: 'GET', url: '/api/scales/SCALE-3KG/status' });
    expect(batches.statusCode).toBe(200);
    expect(json(scale.payload)).toMatchObject({ connected: true, inCalibration: true });
  });

  it('returns identical scenario data across reloads', async () => {
    const first = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/status',
      payload: { status: 'COMPLETE' },
    });
    await app.inject({ method: 'POST', url: '/api/scenario/reload' });
    const second = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    expect(second.payload).toBe(first.payload);
  });
});
