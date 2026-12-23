import type { Db } from '../db/connection.js';
import type { AuditLog } from '../audit/audit-log.js';
import type { BatchCache, CachedBatch } from '../orgatex/batch-cache.js';
import type { BatchStatus } from '../adapters/orgatex/port.js';

/**
 * Batch management — FR-01, FR-02, FR-03, FR-04.
 *
 * Eligibility is decided HERE, server-side. The UI renders the answer; it does not
 * compute it (boundary B5). A client-side rule is bypassable by anyone with the
 * network tab open.
 */

/**
 * Why a batch cannot be selected.
 *
 * Typed values rather than free text, so the UI can translate them (NFR-11) and so
 * the reason cannot drift between call sites.
 */
export type RefusalReason =
  | 'NOT_RELEASED'
  | 'ALREADY_COMPLETE'
  | 'BATCH_IN_PROGRESS_ELSEWHERE'
  | 'ANOTHER_BATCH_ACTIVE'
  | 'UNKNOWN_BATCH'
  | 'NO_RECIPE';

export interface QueueEntry extends CachedBatch {
  readonly selectable: boolean;
  /** Present when `selectable` is false. Rendered, never recomputed by the UI. */
  readonly refusalReason: RefusalReason | undefined;
}

export interface QueueView {
  readonly entries: readonly QueueEntry[];
  readonly refreshedAt: string | undefined;
  readonly ageMs: number | undefined;
  readonly servedFromCache: boolean;
}

export interface BatchContext {
  readonly batchId: string;
  readonly orderId: string;
  readonly machine: string;
  readonly shade: string;
  readonly operatorId: string;
  readonly selectedAt: string;
  /**
   * True when the MES has stopped listing this batch while it is being weighed.
   *
   * ADR-3 records this as an open risk: a refresh REPLACES, so a batch withdrawn
   * upstream would otherwise vanish mid-weighing with no explanation. It is
   * reported rather than silently dropped.
   */
  readonly upstreamMissing: boolean;
}

export type SelectionResult =
  | { readonly ok: true; readonly context: BatchContext }
  | { readonly ok: false; readonly reason: RefusalReason };

/**
 * Statuses a batch may be selected in — **D-06**.
 *
 * `RELEASED` is the normal case (BR-03). `WEIGHING` is included **solely** so an
 * interrupted session can be resumed; without it NFR-06 is unsatisfiable.
 *
 * The prototype permits selecting `QUEUED` batches. That behaviour is **rejected**
 * as contrary to BR-03 — weighing against a recipe still being changed upstream is
 * the error the rule exists to prevent.
 */
const SELECTABLE: readonly BatchStatus[] = ['RELEASED', 'WEIGHING'];

interface ActiveRow {
  readonly batch_id: string;
  readonly operator_id: string;
  readonly selected_at: string;
  readonly selection_input: string;
  readonly upstream_missing: number;
}

export interface BatchService {
  /** The queue with eligibility already decided. */
  queue(now?: number): QueueView;
  refreshQueue(): Promise<QueueView>;
  select(
    batchId: string,
    operatorId: string,
    input: 'scan' | 'touch',
  ): SelectionResult;
  activeContext(): BatchContext | undefined;
  clearActive(reason: string): void;
  /** Reconcile the active batch against the latest queue (ADR-3 open risk). */
  reconcileActive(): { upstreamMissing: boolean };
}

export function createBatchService(
  db: Db,
  cache: BatchCache,
  audit: AuditLog,
): BatchService {
  const selectActive = db.prepare<[], ActiveRow>('SELECT * FROM active_batch WHERE id = 1');
  const upsertActive = db.prepare<[string, string, string, string], unknown>(`
    INSERT INTO active_batch (id, batch_id, operator_id, selected_at, selection_input)
    VALUES (1, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      batch_id = excluded.batch_id,
      operator_id = excluded.operator_id,
      selected_at = excluded.selected_at,
      selection_input = excluded.selection_input,
      upstream_missing = 0
  `);
  const deleteActive = db.prepare('DELETE FROM active_batch WHERE id = 1');
  const markMissing = db.prepare<[number], unknown>(
    'UPDATE active_batch SET upstream_missing = ? WHERE id = 1',
  );
  const hasRecipe = db.prepare<[string], { n: number }>(
    'SELECT COUNT(*) AS n FROM cached_component WHERE batch_id = ?',
  );

  function refusalFor(batch: CachedBatch, activeId: string | undefined): RefusalReason | undefined {
    if (batch.status === 'COMPLETE') return 'ALREADY_COMPLETE';
    if (!SELECTABLE.includes(batch.status)) return 'NOT_RELEASED';
    // Another batch already open. Switching mid-batch silently would abandon
    // partially gathered state with no record of why.
    if (activeId !== undefined && activeId !== batch.batchId) return 'ANOTHER_BATCH_ACTIVE';
    return undefined;
  }

  function buildQueue(snapshot: ReturnType<BatchCache['read']>): QueueView {
    const active = selectActive.get();
    const entries = snapshot.batches.map((batch): QueueEntry => {
      const reason = refusalFor(batch, active?.batch_id);
      return {
        ...batch,
        selectable: reason === undefined,
        refusalReason: reason,
      };
    });
    return {
      entries,
      refreshedAt: snapshot.refreshedAt,
      ageMs: snapshot.ageMs,
      servedFromCache: snapshot.servedFromCache,
    };
  }

  function contextFrom(row: ActiveRow): BatchContext | undefined {
    const batch = cache.findBatch(row.batch_id);
    if (batch === undefined) {
      // The batch is gone from the cache but the station is still weighing it.
      // Report it; the operator must not be left with an empty header.
      return {
        batchId: row.batch_id,
        orderId: 'unknown',
        machine: 'unknown',
        shade: 'unknown',
        operatorId: row.operator_id,
        selectedAt: row.selected_at,
        upstreamMissing: true,
      };
    }
    return {
      batchId: batch.batchId,
      orderId: batch.orderId,
      machine: batch.machine,
      shade: batch.shade,
      operatorId: row.operator_id,
      selectedAt: row.selected_at,
      upstreamMissing: row.upstream_missing === 1,
    };
  }

  function reconcile(): { upstreamMissing: boolean } {
    const row = selectActive.get();
    if (row === undefined) return { upstreamMissing: false };

    const stillListed = cache.findBatch(row.batch_id) !== undefined;
    const missing = !stillListed;

    if (missing && row.upstream_missing !== 1) {
      // ADR-3's recorded risk, realised. The batch is NOT dropped: the operator
      // is mid-weighing and the work already done is real.
      markMissing.run(1);
      audit.append({
        eventType: 'BATCH_SELECTION_REFUSED',
        actorId: row.operator_id,
        batchId: row.batch_id,
        detail: { reason: 'UPSTREAM_WITHDREW_ACTIVE_BATCH' },
      });
    } else if (!missing && row.upstream_missing === 1) {
      markMissing.run(0);
    }

    return { upstreamMissing: missing };
  }

  return {
    queue(now?: number): QueueView {
      return buildQueue(cache.read(now));
    },

    async refreshQueue(): Promise<QueueView> {
      const snapshot = await cache.refresh();
      // Reconcile AFTER the refresh: an active batch that vanished upstream can
      // only be detected against freshly fetched data.
      reconcile();
      return buildQueue(snapshot);
    },

    select(batchId, operatorId, input): SelectionResult {
      const batch = cache.findBatch(batchId);
      if (batch === undefined) {
        audit.append({
          eventType: 'BATCH_SELECTION_REFUSED',
          actorId: operatorId,
          batchId,
          detail: { reason: 'UNKNOWN_BATCH', input },
        });
        return { ok: false, reason: 'UNKNOWN_BATCH' };
      }

      const active = selectActive.get();
      // Re-checked at selection time, not trusted from the render. A status that
      // changed between the two must not be authorised by the stale view.
      const reason = refusalFor(batch, active?.batch_id);
      if (reason !== undefined) {
        audit.append({
          eventType: 'BATCH_SELECTION_REFUSED',
          actorId: operatorId,
          batchId,
          detail: { reason, status: batch.status, input },
        });
        return { ok: false, reason };
      }

      if ((hasRecipe.get(batchId)?.n ?? 0) === 0) {
        // A released batch with no recipe is a data error, and a distinct one: the
        // operator should be told the recipe is missing, not that the batch is
        // unreleased.
        audit.append({
          eventType: 'BATCH_SELECTION_REFUSED',
          actorId: operatorId,
          batchId,
          detail: { reason: 'NO_RECIPE', input },
        });
        return { ok: false, reason: 'NO_RECIPE' };
      }

      upsertActive.run(batchId, operatorId, new Date().toISOString(), input);
      audit.append({
        eventType: 'BATCH_SELECTED',
        actorId: operatorId,
        batchId,
        // The input method is cheap to record and is the first question asked
        // after a wrong-batch incident.
        detail: { input, status: batch.status },
      });

      const row = selectActive.get();
      const context = row === undefined ? undefined : contextFrom(row);
      if (context === undefined) throw new Error('active batch vanished after selection');
      return { ok: true, context };
    },

    activeContext(): BatchContext | undefined {
      const row = selectActive.get();
      return row === undefined ? undefined : contextFrom(row);
    },

    clearActive(reason: string): void {
      const row = selectActive.get();
      deleteActive.run();
      if (row !== undefined) {
        audit.append({
          eventType: 'BATCH_SELECTION_REFUSED',
          actorId: row.operator_id,
          batchId: row.batch_id,
          detail: { reason: `cleared: ${reason}` },
        });
      }
    },

    reconcileActive(): { upstreamMissing: boolean } {
      return reconcile();
    },
  };
}
