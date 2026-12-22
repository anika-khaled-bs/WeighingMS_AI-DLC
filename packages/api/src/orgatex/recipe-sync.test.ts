import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { format, toDecimalString } from '@weighingms/shared';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createHttpOrgatexAdapter } from '../adapters/orgatex/http-adapter.js';
import type { ConsumptionPosting, OrgatexPort } from '../adapters/orgatex/port.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createBatchCache, type BatchCache } from './batch-cache.js';
import { createRecipeCache, type RecipeCache } from './recipe-cache.js';
import { createSyncQueue, type SyncQueue } from './sync-queue.js';
import { readOrgatexHealth } from './health.js';

let db: Db;
let dummy: FastifyInstance;
let baseUrl: string;
let port: OrgatexPort;
let batches: BatchCache;
let recipes: RecipeCache;
let queue: SyncQueue;
let audit: AuditLog;

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  baseUrl = `http://127.0.0.1:${String(address.port)}`;
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  port = createHttpOrgatexAdapter({ baseUrl, timeoutMs: 2000 });
  audit = createAuditLog(db);
  batches = createBatchCache(db, port);
  recipes = createRecipeCache(db, port);
  queue = createSyncQueue(db, port, audit);
  await batches.refresh();
});

afterEach(async () => {
  await dummy.close();
  closeDatabase(db);
});

const faultOrgatex = (faulted: boolean): Promise<unknown> =>
  dummy.inject({
    method: 'POST',
    url: '/api/scenario/faults/orgatex',
    payload: { faulted },
  });

const posting = (over: Partial<ConsumptionPosting> = {}): ConsumptionPosting => ({
  batchId: 'B-24187',
  componentId: 'DYE-4471-Y',
  actualQty: '94.2',
  unit: 'g',
  lotId: '2026-0387',
  operatorId: 'OP-1',
  recordedAt: '2026-12-22T12:00:00Z',
  idempotencyKey: 'B-24187:DYE-4471-Y',
  ...over,
});

// ---------------------------------------------------------------------------
// Bolt 010 — recipe and masters
// ---------------------------------------------------------------------------

describe('recipe cache — FR-05', () => {
  it('loads the five components in MES sequence, not alphabetically', async () => {
    const result = await recipes.refresh('B-24187');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.recipe.components.map((c) => c.name)).toEqual([
      'Remazol Brill. Blue RSPL',
      'Remazol Red RB',
      'Remazol Yellow RGB',
      'Sodium Sulphate',
      'Soda Ash',
    ]);
  });

  it('preserves exact decimals through MES -> JSON -> SQLite TEXT -> Quantity', async () => {
    // The chain that matters. Every link is somewhere the precision could be lost,
    // and a lost digit here is a wrong target the operator weighs against.
    const result = await recipes.refresh('B-24187');
    if (!result.ok) throw new Error('refresh failed');
    const byName = new Map(result.recipe.components.map((c) => [c.name, c]));

    expect(toDecimalString(byName.get('Sodium Sulphate')!.target)).toBe('24.000');
    expect(format(byName.get('Sodium Sulphate')!.target)).toBe('24.000');
    expect(toDecimalString(byName.get('Remazol Yellow RGB')!.target)).toBe('94.0');
    expect(toDecimalString(byName.get('Remazol Yellow RGB')!.tolerance)).toBe('0.5');
    expect(toDecimalString(byName.get('Soda Ash')!.tolerance)).toBe('0.048');
  });

  it('stores quantities as TEXT, never REAL', async () => {
    await recipes.refresh('B-24187');
    const columns = db
      .prepare<[], { name: string; type: string }>(
        "SELECT name, type FROM pragma_table_info('cached_component')",
      )
      .all();
    for (const q of ['target_qty', 'tolerance_qty', 'tare_qty', 'axis_max']) {
      expect(columns.find((c) => c.name === q)?.type).toBe('TEXT');
    }
  });

  it('keeps tolerance as data, not a percentage of target', async () => {
    // 6.0/1240.0 is 0.48% while 0.5/94.0 is 0.53%. Deriving tolerance from a single
    // percentage would corrupt the targets.
    const result = await recipes.refresh('B-24187');
    if (!result.ok) throw new Error('refresh failed');
    const tolerances = result.recipe.components.map((c) => toDecimalString(c.tolerance));
    expect(tolerances).toEqual(['6.0', '2.0', '0.5', '0.120', '0.048']);
  });

  it('carries the id/code mismatch so verification cannot key on the prefix', async () => {
    const result = await recipes.refresh('B-24187');
    if (!result.ok) throw new Error('refresh failed');
    const blue = result.recipe.components.find((c) => c.componentId === 'DYE-4471-B');
    const yellow = result.recipe.components.find((c) => c.componentId === 'DYE-4471-Y');
    expect(blue?.code).toBe('DYE-1180');
    expect(yellow?.code).toBe('DYE-4471');
  });

  it('flags cached recipes as non-authoritative with an age', async () => {
    const result = await recipes.refresh('B-24187');
    if (!result.ok) throw new Error('refresh failed');
    expect(result.recipe.components.every((c) => c.authoritative === false)).toBe(true);
    expect(result.recipe.ageMs).toBeGreaterThanOrEqual(0);
  });

  it('serves the cached recipe when the MES is unreachable (NFR-03)', async () => {
    await recipes.refresh('B-24187');
    await faultOrgatex(true);

    const offline = await recipes.refresh('B-24187');
    expect(offline.ok).toBe(true);
    if (!offline.ok) return;
    expect(offline.recipe.components).toHaveLength(5);
    expect(offline.recipe.servedFromCache).toBe(true);
  });

  it('rejects a recipe with duplicate sequences before caching anything', async () => {
    const bad: OrgatexPort = {
      ...port,
      fetchRecipe: () =>
        Promise.resolve({
          ok: true,
          value: {
            batchId: 'B-24187',
            components: [
              { id: 'A', code: 'A', name: 'A', colour: '#000', sequence: 1, targetQty: '1.0', toleranceQty: '0.1', unit: 'g' as const, scaleId: 'S', axisMax: '2', lotId: 'L', containerId: 'C', tareQty: '0' },
              { id: 'B', code: 'B', name: 'B', colour: '#000', sequence: 1, targetQty: '1.0', toleranceQty: '0.1', unit: 'g' as const, scaleId: 'S', axisMax: '2', lotId: 'L', containerId: 'C', tareQty: '0' },
            ],
          },
        }),
    };
    const result = await createRecipeCache(db, bad).refresh('B-24187');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.message).toContain('duplicate sequence');
    // Nothing was cached — a bad recipe must not reach the operator half-rendered.
    expect(recipes.read('B-24187').ok).toBe(false);
  });

  it('rejects an empty recipe', async () => {
    const empty: OrgatexPort = {
      ...port,
      fetchRecipe: () =>
        Promise.resolve({ ok: true, value: { batchId: 'B-24187', components: [] } }),
    };
    const result = await createRecipeCache(db, empty).refresh('B-24187');
    expect(result.ok).toBe(false);
  });

  it('rejects a zero target', async () => {
    const zero: OrgatexPort = {
      ...port,
      fetchRecipe: () =>
        Promise.resolve({
          ok: true,
          value: {
            batchId: 'B-24187',
            components: [
              { id: 'A', code: 'A', name: 'A', colour: '#000', sequence: 1, targetQty: '0.0', toleranceQty: '0.1', unit: 'g' as const, scaleId: 'S', axisMax: '2', lotId: 'L', containerId: 'C', tareQty: '0' },
            ],
          },
        }),
    };
    const result = await createRecipeCache(db, zero).refresh('B-24187');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.message).toContain('zero target');
  });

  it('rejects a quantity arriving as a JSON number at the adapter', async () => {
    const floaty: typeof fetch = () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            batchId: 'B-24187',
            components: [
              { id: 'A', code: 'A', name: 'A', colour: '#000', sequence: 1, targetQty: 94.2, toleranceQty: '0.5', unit: 'g', scaleId: 'S', axisMax: '2', lotId: 'L', containerId: 'C', tareQty: '0' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const adapter = createHttpOrgatexAdapter({ baseUrl, fetchImpl: floaty });
    const result = await adapter.fetchRecipe('B-24187');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.kind).toBe('MALFORMED');
  });
});

// ---------------------------------------------------------------------------
// Bolt 011 — consumption posting
// ---------------------------------------------------------------------------

describe('consumption posting — FR-26', () => {
  it('posts a confirmed consumption to the MES', async () => {
    queue.enqueue(posting());
    const result = await queue.drain();
    expect(result.sent).toBe(1);

    const stored = await dummy.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    const body = JSON.parse(stored.payload) as { consumption: { actualQty: string }[] };
    expect(body.consumption[0]?.actualQty).toBe('94.2');
  });

  it('preserves the exact decimal through the post', async () => {
    queue.enqueue(posting({ componentId: 'AUX-0101', actualQty: '23.980', unit: 'kg', idempotencyKey: 'k-sulphate' }));
    await queue.drain();
    const stored = await dummy.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    expect(stored.payload).toContain('"actualQty":"23.980"');
  });

  it('never double-counts a retried posting', async () => {
    // The single most important assertion here: duplicate consumption corrupts MES
    // stock, and a crash between post and acknowledgement is the normal route.
    queue.enqueue(posting());
    await queue.drain();
    // Force a second attempt of the same key by re-enqueueing.
    queue.enqueue(posting());
    await queue.drain();

    const stored = await dummy.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    const body = JSON.parse(stored.payload) as { consumption: unknown[] };
    expect(body.consumption).toHaveLength(1);
  });

  it('enqueues the same idempotency key only once', () => {
    queue.enqueue(posting());
    queue.enqueue(posting());
    queue.enqueue(posting());
    expect(queue.all()).toHaveLength(1);
  });

  it('audits a successful post', async () => {
    queue.enqueue(posting());
    await queue.drain();
    const types = audit.forBatch('B-24187').map((e) => e.eventType);
    expect(types).toContain('SYNC_QUEUED');
    expect(types).toContain('CONSUMPTION_POSTED');
  });
});

// ---------------------------------------------------------------------------
// Bolt 012 — sync queue and health
// ---------------------------------------------------------------------------

describe('offline sync queue — FR-31, NFR-03', () => {
  it('keeps the posting when the MES is down, and sends it on recovery', async () => {
    await faultOrgatex(true);
    queue.enqueue(posting());
    const whileDown = await queue.drain();
    expect(whileDown.sent).toBe(0);
    expect(queue.pendingCount()).toBe(1);

    await faultOrgatex(false);
    // Past the backoff window.
    const afterRecovery = await queue.drain(Date.now() + 60_000);
    expect(afterRecovery.sent).toBe(1);
    expect(queue.pendingCount()).toBe(0);
  });

  it('survives a restart with a non-empty queue', () => {
    // The test that catches an in-memory queue. An outage plus a restart is the
    // exact scenario the queue exists for.
    const file = `/tmp/weighingms-sync-${String(Date.now())}.sqlite`;
    const first = openDatabase({ file });
    migrate(first);
    createSyncQueue(first, port, createAuditLog(first)).enqueue(posting());
    closeDatabase(first);

    const second = openDatabase({ file });
    const reopened = createSyncQueue(second, port, createAuditLog(second));
    expect(reopened.pendingCount()).toBe(1);
    expect(reopened.all()[0]?.actualQty).toBe('94.2');
    closeDatabase(second);
  });

  it('posts in creation order', async () => {
    await faultOrgatex(true);
    for (const id of ['DYE-4471-B', 'DYE-2204-R', 'DYE-4471-Y']) {
      queue.enqueue(posting({ componentId: id, idempotencyKey: `k-${id}` }));
    }
    await faultOrgatex(false);
    await queue.drain(Date.now() + 60_000);

    const stored = await dummy.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    const body = JSON.parse(stored.payload) as { consumption: { componentId: string }[] };
    expect(body.consumption.map((c) => c.componentId)).toEqual([
      'DYE-4471-B',
      'DYE-2204-R',
      'DYE-4471-Y',
    ]);
  });

  it('backs off rather than hammering a dead MES', async () => {
    await faultOrgatex(true);
    queue.enqueue(posting());
    const now = Date.now();
    await queue.drain(now);
    // Immediately retrying finds nothing due: the entry is in backoff.
    const immediate = await queue.drain(now);
    expect(immediate.attempted).toBe(0);
  });

  it('records the attempt count and last error', async () => {
    await faultOrgatex(true);
    queue.enqueue(posting());
    await queue.drain();
    const entry = queue.all()[0];
    expect(entry?.attempts).toBe(1);
    expect(entry?.lastError).toContain('503');
  });

  it('parks a rejected posting immediately rather than retrying forever', async () => {
    // A 4xx means the data is wrong. Eight pointless attempts help nobody.
    queue.enqueue(posting({ batchId: 'NOT-A-BATCH', idempotencyKey: 'k-bad' }));
    const result = await queue.drain();
    expect(result.dead).toBe(1);
    expect(queue.deadCount()).toBe(1);
    expect(queue.pendingCount()).toBe(0);
  });

  it('completes a full offline cycle for the whole batch', async () => {
    await faultOrgatex(true);
    for (const [id, qty, unit] of [
      ['DYE-4471-B', '1241.5', 'g'],
      ['DYE-2204-R', '385.4', 'g'],
      ['DYE-4471-Y', '94.2', 'g'],
      ['AUX-0101', '23.980', 'kg'],
      ['AUX-0107', '9.621', 'kg'],
    ] as const) {
      queue.enqueue(posting({ componentId: id, actualQty: qty, unit, idempotencyKey: `k-${id}` }));
    }
    expect(queue.pendingCount()).toBe(5);

    await faultOrgatex(false);
    const result = await queue.drain(Date.now() + 60_000);
    expect(result.sent).toBe(5);

    const stored = await dummy.inject({
      method: 'GET',
      url: '/api/batches/B-24187/consumption',
    });
    const body = JSON.parse(stored.payload) as { consumption: unknown[] };
    expect(body.consumption).toHaveLength(5);
  });
});

describe('integration health — FR-34', () => {
  it('reports connected after a successful refresh', () => {
    expect(readOrgatexHealth(db, queue).link).toBe('connected');
  });

  it('reports never-connected before any contact', () => {
    const fresh = openDatabase({ file: ':memory:' });
    migrate(fresh);
    const health = readOrgatexHealth(
      fresh,
      createSyncQueue(fresh, port, createAuditLog(fresh)),
    );
    expect(health.link).toBe('never-connected');
    // Distinct from disconnected: no connection was lost, and there is no stale
    // data to warn about.
    expect(health.cacheAgeMs).toBeUndefined();
    closeDatabase(fresh);
  });

  it('reports degraded on a recent failure, not disconnected', async () => {
    await faultOrgatex(true);
    await batches.refresh();
    expect(readOrgatexHealth(db, queue).link).toBe('degraded');
  });

  it('reports disconnected once the cache is materially stale', async () => {
    await faultOrgatex(true);
    await batches.refresh();
    // Twenty seconds later, the same failure is no longer a blip.
    expect(readOrgatexHealth(db, queue, Date.now() + 20_000).link).toBe('disconnected');
  });

  it('reports cache age so the strip can be honest about staleness', () => {
    const health = readOrgatexHealth(db, queue, Date.now() + 3_600_000);
    expect(health.cacheAgeMs).toBeGreaterThanOrEqual(3_600_000);
  });

  it('reports the pending sync count', async () => {
    await faultOrgatex(true);
    queue.enqueue(posting());
    await queue.drain();
    expect(readOrgatexHealth(db, queue).pendingSyncCount).toBe(1);
  });

  it('surfaces the last error', async () => {
    await faultOrgatex(true);
    await batches.refresh();
    expect(readOrgatexHealth(db, queue).lastError).toContain('503');
  });

  it('recovers to connected without a restart', async () => {
    await faultOrgatex(true);
    await batches.refresh();
    await faultOrgatex(false);
    await batches.refresh();
    expect(readOrgatexHealth(db, queue).link).toBe('connected');
  });
});
