import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';
import { reload } from '../scenario/store.js';

let app: FastifyInstance;

beforeEach(async () => {
  reload();
  app = buildApp();
  await app.ready();
});

afterEach(async () => {
  await app.close();
});

const json = (payload: string): unknown => JSON.parse(payload) as unknown;

describe('GET /api/batches — the queue (FR-01)', () => {
  it('returns the four batches named in Workbook Step 19', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches' });
    expect(res.statusCode).toBe(200);
    const body = json(res.payload) as { batches: { batchId: string }[] };
    expect(body.batches.map((b) => b.batchId)).toEqual([
      'B-24187',
      'B-24188',
      'B-24190',
      'B-24191',
    ]);
  });

  it('carries batches in several statuses, so FR-02 has something to refuse', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches' });
    const body = json(res.payload) as { batches: { status: string }[] };
    const statuses = new Set(body.batches.map((b) => b.status));
    expect(statuses.has('RELEASED')).toBe(true);
    expect(statuses.has('QUEUED')).toBe(true);
  });

  it('gives B-24187 the context from Workbook Step 17', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187' });
    expect(json(res.payload)).toMatchObject({
      batchId: 'B-24187',
      orderId: 'SO-9931',
      machine: 'JET-04',
      shade: 'Teal 4C',
      status: 'RELEASED',
    });
  });

  it('404s an unknown batch with a typed error rather than an empty 200', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/NOPE' });
    expect(res.statusCode).toBe(404);
    expect(json(res.payload)).toMatchObject({ error: 'BATCH_NOT_FOUND' });
  });
});

describe('GET /api/batches/:id/recipe — the recipe (FR-05)', () => {
  it('returns the five seed components in sequence', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    expect(res.statusCode).toBe(200);
    const body = json(res.payload) as { components: { name: string; sequence: number }[] };
    expect(body.components.map((c) => c.name)).toEqual([
      'Remazol Brill. Blue RSPL',
      'Remazol Red RB',
      'Remazol Yellow RGB',
      'Sodium Sulphate',
      'Soda Ash',
    ]);
    expect(body.components.map((c) => c.sequence)).toEqual([1, 2, 3, 4, 5]);
  });

  it('serialises every quantity as a STRING, never a JSON number (NFR-16)', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    // Inspect the raw payload: a JSON number would be destroyed by IEEE-754 on the
    // way in, and the parsed object would not show it.
    expect(res.payload).toContain('"targetQty":"24.000"');
    expect(res.payload).toContain('"targetQty":"1240.0"');
    expect(res.payload).toContain('"toleranceQty":"0.5"');
    expect(res.payload).not.toMatch(/"targetQty":\s*\d/);
  });

  it('preserves the 24.000 kg trailing zeros that a JSON number would drop', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    const body = json(res.payload) as { components: { targetQty: string }[] };
    expect(body.components[3]?.targetQty).toBe('24.000');
  });

  it('preserves the id/code mismatch that makes prefix matching unsafe', async () => {
    // DYE-4471-B carries code DYE-1180; DYE-4471-Y carries code DYE-4471. Matching
    // on the id prefix "DYE-4471" would accept the wrong material. Preserved
    // deliberately so FR-07 verification is tested against a real trap.
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    const body = json(res.payload) as { components: { id: string; code: string }[] };
    const blue = body.components.find((c) => c.id === 'DYE-4471-B');
    const yellow = body.components.find((c) => c.id === 'DYE-4471-Y');
    expect(blue?.code).toBe('DYE-1180');
    expect(yellow?.code).toBe('DYE-4471');
    expect(blue?.code).not.toBe(yellow?.code);
  });

  it('carries an axis maximum distinct from scale capacity', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187/recipe' });
    const body = json(res.payload) as { components: { axisMax: string; scaleId: string }[] };
    // Yellow RGB: 125 g axis, on a 3 kg scale. Using capacity would make its
    // ±0.5 g band span 0.03% of the progress bar and disappear (Finding 10.5).
    expect(body.components[2]?.axisMax).toBe('125');
    expect(body.components[2]?.scaleId).toBe('SCALE-3KG');
  });
});

describe('POST /api/batches/:id/consumption — write-back (FR-26)', () => {
  const posting = {
    componentId: 'DYE-4471-Y',
    actualQty: '94.2',
    unit: 'g',
    lotId: '2026-0387',
    operatorId: 'OP-1',
    idempotencyKey: 'B-24187:DYE-4471-Y',
  };

  it('accepts a valid posting and stores it', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: posting,
    });
    expect(res.statusCode).toBe(201);
    expect(json(res.payload)).toMatchObject({ accepted: true, duplicate: false });

    const stored = await app.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    const body = json(stored.payload) as { consumption: { actualQty: string }[] };
    expect(body.consumption).toHaveLength(1);
    expect(body.consumption[0]?.actualQty).toBe('94.2');
  });

  it('stores the same idempotency key exactly once', async () => {
    // The most important test here. Duplicate consumption corrupts MES stock, and a
    // crash between post and acknowledgement is the normal route to a retry.
    for (let i = 0; i < 3; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/batches/B-24187/consumption',
        payload: posting,
      });
    }
    const stored = await app.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    const body = json(stored.payload) as { consumption: unknown[] };
    expect(body.consumption).toHaveLength(1);
  });

  it('reports a repeat as a duplicate rather than silently succeeding', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: posting,
    });
    const second = await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: posting,
    });
    expect(second.statusCode).toBe(200);
    expect(json(second.payload)).toMatchObject({ duplicate: true });
  });

  it('enforces referential integrity on the batch', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/batches/NOPE/consumption',
      payload: posting,
    });
    expect(res.statusCode).toBe(404);
  });

  it('enforces referential integrity on the component', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: { ...posting, componentId: 'NOT-A-COMPONENT' },
    });
    expect(res.statusCode).toBe(400);
    expect(json(res.payload)).toMatchObject({ error: 'UNKNOWN_COMPONENT' });
  });

  it('names every missing field rather than failing opaquely', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: { componentId: 'DYE-4471-Y' },
    });
    expect(res.statusCode).toBe(400);
    const body = json(res.payload) as { message: string };
    expect(body.message).toContain('actualQty');
    expect(body.message).toContain('idempotencyKey');
  });

  it('rejects a quantity sent as a JSON number', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      // 94.2 as a number has already been through IEEE-754 before arriving.
      payload: { ...posting, actualQty: 94.2 },
    });
    expect(res.statusCode).toBe(400);
  });

  it('preserves the exact decimal of a posted quantity', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: { ...posting, componentId: 'AUX-0101', actualQty: '23.980', unit: 'kg' },
    });
    const stored = await app.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    expect(stored.payload).toContain('"actualQty":"23.980"');
  });
});

describe('scenario control', () => {
  it('resets to the initial condition, so demos are repeatable', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/consumption',
      payload: {
        componentId: 'DYE-4471-Y',
        actualQty: '94.2',
        unit: 'g',
        lotId: '2026-0387',
        operatorId: 'OP-1',
        idempotencyKey: 'k1',
      },
    });
    await app.inject({ method: 'POST', url: '/api/scenario/reload' });

    const after = await app.inject({ method: 'GET', url: '/api/consumption' });
    expect((json(after.payload) as { consumption: unknown[] }).consumption).toHaveLength(0);
  });

  it('does not let a posting mutate the seed fixture', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/batches/B-24187/status',
      payload: { status: 'COMPLETE' },
    });
    await app.inject({ method: 'POST', url: '/api/scenario/reload' });
    const res = await app.inject({ method: 'GET', url: '/api/batches/B-24187' });
    expect(json(res.payload)).toMatchObject({ status: 'RELEASED' });
  });

  it('reports health', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(json(res.payload)).toMatchObject({ status: 'ok' });
  });
});
