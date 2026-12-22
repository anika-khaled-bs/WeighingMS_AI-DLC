import type { Db } from '../db/connection.js';
import type { OrgatexPort, RemoteBatch } from '../adapters/orgatex/port.js';

/**
 * Read-through cache of the OrgaTEX batch queue — FR-01.
 *
 * ⚠️  **CACHED DATA IS NEVER AUTHORITATIVE (DR-03).**
 *
 * The cache exists so weighing can continue when the MES is unreachable (NFR-03).
 * It is not a second source of truth (C-01): where the cache and the MES disagree,
 * the MES wins, and a refresh REPLACES rather than merges.
 *
 * Every row returned from here carries `authoritative: false` and an age, so no
 * consumer can mistake stale data for current and the UI can say so honestly.
 */

export interface CachedBatch extends RemoteBatch {
  /** Always false. Present so the distinction is visible at every call site. */
  readonly authoritative: false;
  readonly refreshedAt: string;
}

export interface QueueSnapshot {
  readonly batches: readonly CachedBatch[];
  /** When the queue was last successfully refreshed, or undefined if never. */
  readonly refreshedAt: string | undefined;
  /** Milliseconds since that refresh, or undefined if never refreshed. */
  readonly ageMs: number | undefined;
  /** True when this snapshot was served without reaching the MES. */
  readonly servedFromCache: boolean;
}

const QUEUE_COLLECTION = 'batch_queue';

interface BatchRow {
  readonly batch_id: string;
  readonly order_id: string;
  readonly machine: string;
  readonly shade: string;
  readonly status: string;
  readonly refreshed_at: string;
}

export interface BatchCache {
  /** Fetch from the MES and replace the cache. Falls back to cache if unreachable. */
  refresh(): Promise<QueueSnapshot>;
  /** Read the cache without touching the MES. */
  read(now?: number): QueueSnapshot;
  findBatch(batchId: string): CachedBatch | undefined;
}

export function createBatchCache(db: Db, port: OrgatexPort): BatchCache {
  const upsertBatch = db.prepare<
    [string, string, string, string, string, string],
    unknown
  >(`
    INSERT INTO cached_batch (batch_id, order_id, machine, shade, status, refreshed_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (batch_id) DO UPDATE SET
      order_id = excluded.order_id,
      machine = excluded.machine,
      shade = excluded.shade,
      status = excluded.status,
      refreshed_at = excluded.refreshed_at
  `);

  const selectAll = db.prepare<[], BatchRow>(
    'SELECT * FROM cached_batch ORDER BY batch_id',
  );
  const selectOne = db.prepare<[string], BatchRow>(
    'SELECT * FROM cached_batch WHERE batch_id = ?',
  );
  const deleteMissing = db.prepare<[string], unknown>(
    'DELETE FROM cached_batch WHERE batch_id NOT IN (SELECT value FROM json_each(?))',
  );
  const recordRefresh = db.prepare<[string, string, string, string], unknown>(`
    INSERT INTO cache_refresh (collection, refreshed_at, outcome, detail)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (collection) DO UPDATE SET
      refreshed_at = excluded.refreshed_at,
      outcome = excluded.outcome,
      detail = excluded.detail
  `);

  function toCached(row: BatchRow): CachedBatch {
    return {
      batchId: row.batch_id,
      orderId: row.order_id,
      machine: row.machine,
      shade: row.shade,
      status: row.status as RemoteBatch['status'],
      authoritative: false,
      refreshedAt: row.refreshed_at,
    };
  }

  function snapshot(servedFromCache: boolean, now: number): QueueSnapshot {
    // Age is measured from the last SUCCESSFUL contact, not the last attempt. A
    // failed poll every 5 seconds must not make three-day-old recipes look fresh.
    const batches = selectAll.all().map(toCached);
    const lastSuccess = batches.length === 0 ? undefined : batches[0]?.refreshedAt;
    return {
      batches,
      refreshedAt: lastSuccess,
      ageMs: lastSuccess === undefined ? undefined : now - Date.parse(lastSuccess),
      servedFromCache,
    };
  }

  return {
    async refresh(): Promise<QueueSnapshot> {
      const result = await port.fetchBatches();
      const now = Date.now();

      if (!result.ok) {
        // Serve the cache, flagged. The operator keeps working (NFR-03) and the
        // status strip can report staleness rather than implying freshness.
        recordRefresh.run(
          QUEUE_COLLECTION,
          new Date(now).toISOString(),
          'failure',
          result.failure.message,
        );
        return snapshot(true, now);
      }

      const timestamp = new Date(now).toISOString();
      db.transaction(() => {
        for (const batch of result.value) {
          upsertBatch.run(
            batch.batchId,
            batch.orderId,
            batch.machine,
            batch.shade,
            batch.status,
            timestamp,
          );
        }
        // A refresh REPLACES. A batch the MES no longer lists is removed, because
        // retaining it would be the cache asserting something the MES denies.
        deleteMissing.run(JSON.stringify(result.value.map((b) => b.batchId)));
        recordRefresh.run(QUEUE_COLLECTION, timestamp, 'success', '');
      })();

      return snapshot(false, now);
    },

    read(now: number = Date.now()): QueueSnapshot {
      return snapshot(true, now);
    },

    findBatch(batchId: string): CachedBatch | undefined {
      const row = selectOne.get(batchId);
      return row === undefined ? undefined : toCached(row);
    },
  };
}

/** Last contact attempt and its outcome. Exposed for the health projection. */
export interface RefreshStatus {
  readonly refreshedAt: string;
  readonly outcome: 'success' | 'failure';
  readonly detail: string;
}

export function lastRefreshStatus(db: Db): RefreshStatus | undefined {
  const row = db
    .prepare<[string], { refreshed_at: string; outcome: string; detail: string }>(
      'SELECT refreshed_at, outcome, detail FROM cache_refresh WHERE collection = ?',
    )
    .get(QUEUE_COLLECTION);
  if (row === undefined) return undefined;
  return {
    refreshedAt: row.refreshed_at,
    outcome: row.outcome as 'success' | 'failure',
    detail: row.detail,
  };
}
