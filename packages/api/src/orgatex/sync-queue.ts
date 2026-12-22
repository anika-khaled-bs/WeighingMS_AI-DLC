import type { Db } from '../db/connection.js';
import type { ConsumptionPosting, OrgatexPort } from '../adapters/orgatex/port.js';
import type { AuditLog } from '../audit/audit-log.js';

/**
 * Consumption write-back and the deferred sync queue — FR-26, FR-31.
 *
 * Two halves of one design, and neither works alone:
 *
 *   - the MES deduplicates on `idempotencyKey`, so a retry is safe
 *   - the queue retries in creation order, so retries actually happen
 *
 * Without idempotency, retry duplicates consumption and corrupts MES stock. Without
 * the queue, an outage loses the posting. The pairing is the point.
 *
 * **Every posting goes through the queue**, including when the MES is up. A
 * "post directly, queue only on failure" design has two code paths for the same
 * operation, and the rarely-exercised one is the one that matters.
 */

export type SyncState = 'pending' | 'sent' | 'dead';

export interface SyncEntry {
  readonly seq: number;
  readonly idempotencyKey: string;
  readonly batchId: string;
  readonly componentId: string;
  readonly actualQty: string;
  readonly unit: string;
  readonly lotId: string;
  readonly operatorId: string;
  readonly overridden: boolean;
  readonly recordedAt: string;
  readonly state: SyncState;
  readonly attempts: number;
  readonly lastError: string | undefined;
}

export interface DrainResult {
  readonly attempted: number;
  readonly sent: number;
  readonly failed: number;
  readonly dead: number;
}

/** Attempts before an entry is parked rather than retried forever. */
const MAX_ATTEMPTS = 8;
const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 5 * 60_000;

function backoffMs(attempts: number): number {
  return Math.min(BASE_BACKOFF_MS * 2 ** attempts, MAX_BACKOFF_MS);
}

interface Row {
  readonly seq: number;
  readonly idempotency_key: string;
  readonly batch_id: string;
  readonly component_id: string;
  readonly actual_qty: string;
  readonly unit: string;
  readonly lot_id: string;
  readonly operator_id: string;
  readonly overridden: number;
  readonly recorded_at: string;
  readonly state: string;
  readonly attempts: number;
  readonly last_error: string | null;
}

function toEntry(row: Row): SyncEntry {
  return {
    seq: row.seq,
    idempotencyKey: row.idempotency_key,
    batchId: row.batch_id,
    componentId: row.component_id,
    actualQty: row.actual_qty,
    unit: row.unit,
    lotId: row.lot_id,
    operatorId: row.operator_id,
    overridden: row.overridden === 1,
    recordedAt: row.recorded_at,
    state: row.state as SyncState,
    attempts: row.attempts,
    lastError: row.last_error ?? undefined,
  };
}

export interface SyncQueue {
  /** Enqueue a confirmed consumption for posting. Idempotent on the key. */
  enqueue(posting: ConsumptionPosting): SyncEntry;
  /** Attempt every due pending entry, oldest first. */
  drain(now?: number): Promise<DrainResult>;
  pendingCount(): number;
  deadCount(): number;
  entriesFor(batchId: string): readonly SyncEntry[];
  all(): readonly SyncEntry[];
}

export function createSyncQueue(
  db: Db,
  port: OrgatexPort,
  audit: AuditLog,
): SyncQueue {
  const insert = db.prepare<
    [string, string, string, string, string, string, string, number, string, string],
    unknown
  >(`
    INSERT INTO sync_entry (
      idempotency_key, batch_id, component_id, actual_qty, unit,
      lot_id, operator_id, overridden, recorded_at, next_attempt_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (idempotency_key) DO NOTHING
  `);

  const byKey = db.prepare<[string], Row>(
    'SELECT * FROM sync_entry WHERE idempotency_key = ?',
  );
  const due = db.prepare<[string], Row>(
    `SELECT * FROM sync_entry
     WHERE state = 'pending' AND next_attempt_at <= ?
     ORDER BY seq`,
  );
  const markSent = db.prepare<[string, number], unknown>(
    "UPDATE sync_entry SET state = 'sent', attempts = attempts + 1, last_attempt_at = ?, last_error = NULL WHERE seq = ?",
  );
  const markFailed = db.prepare<[string, string, string, number], unknown>(
    `UPDATE sync_entry
     SET attempts = attempts + 1, last_attempt_at = ?, last_error = ?, next_attempt_at = ?
     WHERE seq = ?`,
  );
  const markDead = db.prepare<[string, string, number], unknown>(
    "UPDATE sync_entry SET state = 'dead', attempts = attempts + 1, last_attempt_at = ?, last_error = ? WHERE seq = ?",
  );
  const countPending = db.prepare<[], { n: number }>(
    "SELECT COUNT(*) AS n FROM sync_entry WHERE state = 'pending'",
  );
  const countDead = db.prepare<[], { n: number }>(
    "SELECT COUNT(*) AS n FROM sync_entry WHERE state = 'dead'",
  );
  const forBatch = db.prepare<[string], Row>(
    'SELECT * FROM sync_entry WHERE batch_id = ? ORDER BY seq',
  );
  const selectAll = db.prepare<[], Row>('SELECT * FROM sync_entry ORDER BY seq');

  return {
    enqueue(posting: ConsumptionPosting): SyncEntry {
      const now = new Date().toISOString();
      insert.run(
        posting.idempotencyKey,
        posting.batchId,
        posting.componentId,
        posting.actualQty,
        posting.unit,
        posting.lotId,
        posting.operatorId,
        posting.overridden === true ? 1 : 0,
        posting.recordedAt,
        now,
      );
      const row = byKey.get(posting.idempotencyKey);
      if (row === undefined) {
        throw new Error('sync entry vanished immediately after insert');
      }
      audit.append({
        eventType: 'SYNC_QUEUED',
        actorId: posting.operatorId,
        batchId: posting.batchId,
        componentId: posting.componentId,
        detail: { idempotencyKey: posting.idempotencyKey },
      });
      return toEntry(row);
    },

    async drain(now: number = Date.now()): Promise<DrainResult> {
      const nowIso = new Date(now).toISOString();
      const batch = due.all(nowIso);
      let sent = 0;
      let failed = 0;
      let dead = 0;

      // Sequentially, oldest first. Postings for one batch must not arrive
      // interleaved with another's, and parallelism would buy nothing against a
      // single MES.
      for (const row of batch) {
        const entry = toEntry(row);
        const result = await port.postConsumption({
          batchId: entry.batchId,
          componentId: entry.componentId,
          actualQty: entry.actualQty,
          unit: entry.unit,
          lotId: entry.lotId,
          operatorId: entry.operatorId,
          overridden: entry.overridden,
          recordedAt: entry.recordedAt,
          idempotencyKey: entry.idempotencyKey,
        });

        if (result.ok) {
          markSent.run(new Date().toISOString(), entry.seq);
          audit.append({
            eventType: 'CONSUMPTION_POSTED',
            actorId: entry.operatorId,
            batchId: entry.batchId,
            componentId: entry.componentId,
            detail: {
              actualQty: entry.actualQty,
              unit: entry.unit,
              duplicate: result.value.duplicate,
            },
          });
          sent += 1;
          continue;
        }

        // A REJECTED posting is invalid data. Retrying it forever would loop
        // without ever succeeding, so it is parked for attention immediately
        // rather than after eight pointless attempts.
        const permanentlyBad = result.failure.kind === 'REJECTED';
        const attemptsAfter = entry.attempts + 1;

        if (permanentlyBad || attemptsAfter >= MAX_ATTEMPTS) {
          markDead.run(new Date().toISOString(), result.failure.message, entry.seq);
          dead += 1;
        } else {
          markFailed.run(
            new Date().toISOString(),
            result.failure.message,
            new Date(now + backoffMs(attemptsAfter)).toISOString(),
            entry.seq,
          );
          failed += 1;
        }
      }

      return { attempted: batch.length, sent, failed, dead };
    },

    pendingCount(): number {
      return countPending.get()?.n ?? 0;
    },

    deadCount(): number {
      return countDead.get()?.n ?? 0;
    },

    entriesFor(batchId: string): readonly SyncEntry[] {
      return forBatch.all(batchId).map(toEntry);
    },

    all(): readonly SyncEntry[] {
      return selectAll.all().map(toEntry);
    },
  };
}
