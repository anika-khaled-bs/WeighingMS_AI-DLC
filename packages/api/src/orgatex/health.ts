import type { Db } from '../db/connection.js';
import { lastRefreshStatus } from './batch-cache.js';
import type { SyncQueue } from './sync-queue.js';

/**
 * OrgaTEX integration health — FR-34.
 *
 * One segment of the persistent status strip. Its job is **honesty**: the operator
 * must be able to tell a working station from one quietly running on yesterday's
 * recipes.
 *
 * Three states, not two. A reachable MES returning errors is DEGRADED — distinct
 * from DISCONNECTED, because they need different responses.
 */

export type LinkState = 'connected' | 'degraded' | 'disconnected' | 'never-connected';

export interface OrgatexHealth {
  readonly link: LinkState;
  readonly lastContactAt: string | undefined;
  /** Age of the cached data, from the last SUCCESSFUL refresh. */
  readonly cacheAgeMs: number | undefined;
  readonly pendingSyncCount: number;
  readonly deadSyncCount: number;
  readonly lastError: string | undefined;
}

/**
 * How long without a successful refresh before the link is called disconnected.
 *
 * FR-34 requires a state change to surface within 5 s. This is the staleness window,
 * not the detection latency: detection is immediate on a failed attempt.
 */
const DISCONNECTED_AFTER_MS = 15_000;

export function readOrgatexHealth(
  db: Db,
  queue: SyncQueue,
  now: number = Date.now(),
): OrgatexHealth {
  const status = lastRefreshStatus(db);
  const pendingSyncCount = queue.pendingCount();
  const deadSyncCount = queue.deadCount();

  if (status === undefined) {
    // Never contacted since startup. Distinct from stale: there is no cached data
    // to be stale, and reporting "disconnected" would imply a connection was lost.
    return {
      link: 'never-connected',
      lastContactAt: undefined,
      cacheAgeMs: undefined,
      pendingSyncCount,
      deadSyncCount,
      lastError: undefined,
    };
  }

  // Age is measured from the last SUCCESSFUL refresh (ADR-3). A failed poll every
  // five seconds must not make three-day-old recipes look fresh.
  const lastSuccess = db
    .prepare<[], { refreshed_at: string }>(
      'SELECT MAX(refreshed_at) AS refreshed_at FROM cached_batch',
    )
    .get()?.refreshed_at;

  const cacheAgeMs =
    lastSuccess === null || lastSuccess === undefined
      ? undefined
      : now - Date.parse(lastSuccess);

  let link: LinkState;
  if (status.outcome === 'success') {
    link = 'connected';
  } else if (cacheAgeMs !== undefined && cacheAgeMs < DISCONNECTED_AFTER_MS) {
    // Recently working, now failing. Degraded rather than disconnected: a single
    // blip should not make the strip claim the MES is gone.
    link = 'degraded';
  } else {
    link = 'disconnected';
  }

  return {
    link,
    lastContactAt: status.refreshedAt,
    cacheAgeMs,
    pendingSyncCount,
    deadSyncCount,
    lastError: status.outcome === 'failure' ? status.detail : undefined,
  };
}
