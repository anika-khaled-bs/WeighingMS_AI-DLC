import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createHttpOrgatexAdapter } from '../adapters/orgatex/http-adapter.js';
import type { OrgatexPort } from '../adapters/orgatex/port.js';
import { createBatchCache, lastRefreshStatus, type BatchCache } from './batch-cache.js';

let db: Db;
let dummy: FastifyInstance;
let baseUrl: string;
let port: OrgatexPort;
let cache: BatchCache;

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('dummy did not bind a port');
  }
  baseUrl = `http://127.0.0.1:${String(address.port)}`;

  // The dummies hold module-level state, so faults and scenario changes leak
  // between app instances within a test process. Harmless in production — the
  // station talks to one long-lived dummy service — but tests must reset.
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  port = createHttpOrgatexAdapter({ baseUrl, timeoutMs: 2000 });
  cache = createBatchCache(db, port);
});

afterEach(async () => {
  await dummy.close();
  closeDatabase(db);
});

const faultOrgatex = async (faulted: boolean): Promise<void> => {
  await dummy.inject({
    method: 'POST',
    url: '/api/scenario/faults/orgatex',
    payload: { faulted },
  });
};

describe('refresh — reading the queue through the port', () => {
  it('fetches the four batches and caches them', async () => {
    const snapshot = await cache.refresh();
    expect(snapshot.batches.map((b) => b.batchId)).toEqual([
      'B-24187',
      'B-24188',
      'B-24190',
      'B-24191',
    ]);
    expect(snapshot.servedFromCache).toBe(false);
  });

  it('preserves the statuses that FR-02 will refuse on', async () => {
    const snapshot = await cache.refresh();
    const statuses = new Map(snapshot.batches.map((b) => [b.batchId, b.status]));
    expect(statuses.get('B-24187')).toBe('RELEASED');
    expect(statuses.get('B-24188')).toBe('QUEUED');
  });

  it('finds a single batch from the cache', async () => {
    await cache.refresh();
    expect(cache.findBatch('B-24187')).toMatchObject({
      orderId: 'SO-9931',
      machine: 'JET-04',
      shade: 'Teal 4C',
    });
  });
});

describe('DR-03 — cached data is never authoritative', () => {
  it('flags every cached row as non-authoritative', async () => {
    const snapshot = await cache.refresh();
    expect(snapshot.batches.every((b) => b.authoritative === false)).toBe(true);
  });

  it('reports when the data was refreshed', async () => {
    const snapshot = await cache.refresh();
    expect(snapshot.refreshedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(snapshot.ageMs).toBeGreaterThanOrEqual(0);
  });

  it('reports age from the last SUCCESSFUL contact, not the last attempt', async () => {
    // A failed poll every 5 seconds must not make three-day-old recipes look fresh.
    await cache.refresh();
    const freshAt = cache.read().refreshedAt;

    await faultOrgatex(true);
    await cache.refresh();
    const afterFailure = cache.read();

    expect(afterFailure.refreshedAt).toBe(freshAt);
    expect(lastRefreshStatus(db)?.outcome).toBe('failure');
  });

  it('separates cached tables from mastered data by name', () => {
    const tables = db
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      )
      .all()
      .map((r) => r.name);
    // Anything holding MES data is prefixed `cached_`, so no query can mistake it
    // for WeighingMS-mastered data.
    expect(tables).toContain('cached_batch');
    expect(tables).toContain('cached_component');
    expect(tables).toContain('audit_event'); // mastered — deliberately unprefixed
  });
});

describe('FR-31 — the MES being unreachable does not stop the station', () => {
  it('serves the cache when OrgaTEX is down', async () => {
    await cache.refresh();
    await faultOrgatex(true);

    const snapshot = await cache.refresh();
    expect(snapshot.batches).toHaveLength(4);
    expect(snapshot.servedFromCache).toBe(true);
  });

  it('records why the refresh failed', async () => {
    await faultOrgatex(true);
    await cache.refresh();
    const status = lastRefreshStatus(db);
    expect(status?.outcome).toBe('failure');
    expect(status?.detail).toContain('503');
  });

  it('treats a 5xx as unreachable rather than rejected', async () => {
    // A server error is a transport condition to ride out. A 4xx means the request
    // was wrong and retrying it forever would loop.
    await faultOrgatex(true);
    const result = await port.fetchBatches();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.kind).toBe('UNREACHABLE');
  });

  it('treats an unroutable host as unreachable', async () => {
    const deadPort = createHttpOrgatexAdapter({
      baseUrl: 'http://127.0.0.1:1',
      timeoutMs: 500,
    });
    const result = await deadPort.fetchBatches();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.kind).toBe('UNREACHABLE');
  });

  it('recovers on the next refresh without a restart', async () => {
    await faultOrgatex(true);
    await cache.refresh();
    await faultOrgatex(false);

    const snapshot = await cache.refresh();
    expect(snapshot.servedFromCache).toBe(false);
    expect(lastRefreshStatus(db)?.outcome).toBe('success');
  });
});

describe('C-01 — the cache is not a second source of truth', () => {
  it('removes a batch the MES no longer lists', async () => {
    await cache.refresh();
    expect(cache.findBatch('B-24191')).toBeDefined();

    // Stand up a port that reports a shorter queue, as the MES would after a batch
    // is cancelled upstream.
    const shrinking: OrgatexPort = {
      ...port,
      fetchBatches: () => Promise.resolve({
        ok: true,
        value: [
          {
            batchId: 'B-24187',
            orderId: 'SO-9931',
            machine: 'JET-04',
            shade: 'Teal 4C',
            status: 'RELEASED' as const,
          },
        ],
      }),
    };
    await createBatchCache(db, shrinking).refresh();

    // Retaining it would be the cache asserting something the MES denies.
    expect(cache.findBatch('B-24191')).toBeUndefined();
    expect(cache.findBatch('B-24187')).toBeDefined();
  });

  it('takes the MES status when it disagrees with the cache', async () => {
    await cache.refresh();
    expect(cache.findBatch('B-24188')?.status).toBe('QUEUED');

    await dummy.inject({
      method: 'POST',
      url: '/api/batches/B-24188/status',
      payload: { status: 'RELEASED' },
    });
    await cache.refresh();

    expect(cache.findBatch('B-24188')?.status).toBe('RELEASED');
  });
});

describe('parsing — the adapter rejects what it cannot trust', () => {
  it('rejects an unknown batch status rather than coercing it', async () => {
    // Coercing to RELEASED would make an unschedulable batch selectable, which is
    // the exact failure BR-03 exists to prevent.
    const lying: typeof fetch = () =>
      Promise.resolve(new Response(
        JSON.stringify({
          batches: [
            {
              batchId: 'B-1',
              orderId: 'O',
              machine: 'M',
              shade: 'S',
              status: 'DEFINITELY_NOT_A_STATUS',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ));
    const adapter = createHttpOrgatexAdapter({ baseUrl, fetchImpl: lying });
    const result = await adapter.fetchBatches();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.kind).toBe('MALFORMED');
  });

  it('rejects a non-JSON response', async () => {
    const html: typeof fetch = () =>
      Promise.resolve(new Response('<html>proxy error</html>', { status: 200 }));
    const adapter = createHttpOrgatexAdapter({ baseUrl, fetchImpl: html });
    const result = await adapter.fetchBatches();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.kind).toBe('MALFORMED');
  });

  it('reports a 404 as rejected, not unreachable', async () => {
    const result = await port.fetchBatch('NOT-A-BATCH');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failure.kind).toBe('REJECTED');
      if (result.failure.kind === 'REJECTED') {
        expect(result.failure.status).toBe(404);
      }
    }
  });
});

describe('IR-07 — all MES access is confined to the adapter', () => {
  it('makes no outbound HTTP call outside packages/api/src/adapters', () => {
    // The architectural test. Without it, IR-07 is a convention that erodes the
    // first time someone needs "just one call" from a service.
    //
    // The check is on `fetch(`, which is the actual property: outbound HTTP to an
    // external system. An earlier version also grepped for the string
    // `/api/batches`, which produced a FALSE POSITIVE as soon as the station
    // gained routes of its own — `app.post('/api/batches/:id/select')` is an
    // INBOUND route this service serves, not an outbound call to OrgaTEX.
    //
    // Narrowed rather than allow-listed: adding `server/station.ts` to an
    // exemption list would have made the guard pass while weakening what it
    // asserts.
    const root = join(import.meta.dirname, '..');
    const offenders: string[] = [];

    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) {
          walk(full);
          continue;
        }
        if (!entry.endsWith('.ts') || entry.endsWith('.test.ts')) continue;
        if (full.includes(`${sep}adapters${sep}`)) continue;

        if (/\bfetch\s*\(/.test(readFileSync(full, 'utf8'))) {
          offenders.push(full.slice(root.length + 1));
        }
      }
    };
    walk(root);

    expect(offenders).toEqual([]);
  });

  it('keeps the OrgaTEX base URL inside the adapter', () => {
    // The composition root may CONSTRUCT the adapter — that is its job — but no
    // service may hold a device URL.
    const root = join(import.meta.dirname, '..');
    const offenders: string[] = [];

    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) {
          walk(full);
          continue;
        }
        if (!entry.endsWith('.ts') || entry.endsWith('.test.ts')) continue;
        if (full.includes(`${sep}adapters${sep}`)) continue;
        if (full.endsWith(`server${sep}station.ts`)) continue; // composition root
        if (full.endsWith(`server${sep}index.ts`)) continue; // reads configuration

        if (/https?:\/\//.test(readFileSync(full, 'utf8'))) {
          offenders.push(full.slice(root.length + 1));
        }
      }
    };
    walk(root);

    expect(offenders).toEqual([]);
  });
});
