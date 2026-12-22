import {
  add,
  convert,
  quantity,
  toDecimalString,
  zero,
  type Quantity,
} from '@weighingms/shared';
import type { Db } from '../db/connection.js';
import type { AuditLog, AuditEvent } from '../audit/audit-log.js';
import type { WeighingRecord, WeighingSession } from '../session/weighing-session.js';

/**
 * Batch completion (FR-25) and the traceability set (FR-29).
 *
 * The traceability set is **the artifact the station exists to produce**. The UI is
 * how it is made; this is what is delivered.
 */

export interface CompletionSummary {
  readonly batchId: string;
  readonly records: readonly WeighingRecord[];
  /** Sum of every confirmed actual, normalised to kilograms. */
  readonly totalDispensedKg: string;
  /** True only when every component is genuinely within tolerance. */
  readonly allWithinTolerance: boolean;
  readonly overriddenCount: number;
  readonly completedAt: string;
}

export type CompletionResult =
  | { readonly ok: true; readonly summary: CompletionSummary }
  | {
      readonly ok: false;
      readonly reason: 'INCOMPLETE';
      /** Named, so the operator knows what is left rather than merely that it failed. */
      readonly outstanding: readonly string[];
    };

export interface TraceabilitySet {
  readonly batchId: string;
  readonly complete: boolean;
  readonly records: readonly WeighingRecord[];
  readonly events: readonly AuditEvent[];
  readonly assembledAt: string;
}

export interface TraceabilityService {
  complete(batchId: string, operatorId: string): CompletionResult;
  summary(batchId: string): CompletionSummary | undefined;
  assemble(batchId: string): TraceabilitySet;
  /** Every batch a lot entered. The question the set exists to answer. */
  batchesForLot(lotId: string): readonly string[];
  exportSet(batchId: string, operatorId: string): string;
}

export function createTraceabilityService(
  db: Db,
  session: WeighingSession,
  audit: AuditLog,
  componentsFor: (batchId: string) => readonly { componentId: string; name: string }[],
): TraceabilityService {
  const lotLookup = db.prepare<[string], { batch_id: string }>(
    'SELECT DISTINCT batch_id FROM weighing_record WHERE lot_id = ? ORDER BY batch_id',
  );

  /**
   * Total dispensed, normalised to kilograms.
   *
   * Components are weighed in grams and kilograms, so a single total needs one
   * unit. Converting through the kernel keeps it exact — the five seed actuals
   * total 35.3221 kg, matching the prototype's figure, which is a useful signal
   * that both the arithmetic and the seed data are consistent.
   */
  function total(records: readonly WeighingRecord[]): Quantity<'kg'> {
    let sum = zero('kg');
    for (const r of records) {
      // `convert` multiplies by an exact factor rather than dividing, so the
      // configured precision is never consulted (ADR-2).
      const asKg =
        r.unit === 'kg'
          ? quantity(r.actualQty, 'kg')
          : convert(quantity(r.actualQty, 'g'), 'kg');
      sum = add(sum, asKg);
    }
    return sum;
  }

  function buildSummary(
    batchId: string,
    records: readonly WeighingRecord[],
    completedAt: string,
  ): CompletionSummary {
    return {
      batchId,
      records,
      totalDispensedKg: toDecimalString(total(records)),
      // DERIVED, never asserted. An overridden component is out of tolerance, so
      // printing "ALL WITHIN TOLERANCE" over it would be a falsehood.
      allWithinTolerance: records.every((r) => r.zone === 'ok' && !r.overridden),
      overriddenCount: records.filter((r) => r.overridden).length,
      completedAt,
    };
  }

  return {
    complete(batchId, operatorId): CompletionResult {
      const records = session.recordsFor(batchId);
      const confirmed = new Set(records.map((r) => r.componentId));
      const outstanding = componentsFor(batchId)
        .filter((c) => !confirmed.has(c.componentId))
        .map((c) => c.name);

      if (outstanding.length > 0) {
        return { ok: false, reason: 'INCOMPLETE', outstanding };
      }

      const completedAt = new Date().toISOString();
      const summary = buildSummary(batchId, records, completedAt);

      audit.append({
        eventType: 'BATCH_COMPLETED',
        actorId: operatorId,
        batchId,
        detail: {
          componentCount: records.length,
          totalDispensedKg: summary.totalDispensedKg,
          allWithinTolerance: summary.allWithinTolerance,
          overriddenCount: summary.overriddenCount,
        },
      });

      return { ok: true, summary };
    },

    summary(batchId: string): CompletionSummary | undefined {
      const records = session.recordsFor(batchId);
      if (records.length === 0) return undefined;
      return buildSummary(batchId, records, new Date().toISOString());
    },

    assemble(batchId: string): TraceabilitySet {
      const records = session.recordsFor(batchId);
      return {
        batchId,
        // A partial set is RETURNED, marked incomplete, not refused. An auditor
        // asking about a half-finished batch needs an answer.
        complete: session.isComplete(batchId),
        records,
        // Quits and failed verifications are the near-misses, and an audit of a
        // problem batch asks about them first.
        events: audit.forBatch(batchId),
        assembledAt: new Date().toISOString(),
      };
    },

    batchesForLot(lotId: string): readonly string[] {
      return lotLookup.all(lotId).map((r) => r.batch_id);
    },

    exportSet(batchId: string, operatorId: string): string {
      const set = this.assemble(batchId);

      // An export is a DISCLOSURE BOUNDARY: it leaves the station and may be
      // forwarded on. Taking a copy of the batch record is itself auditable.
      audit.append({
        eventType: 'TRACEABILITY_EXPORTED',
        actorId: operatorId,
        batchId,
        detail: { complete: set.complete, recordCount: set.records.length },
      });

      // Quantities are STRINGS. A JSON number is an IEEE-754 double, so a value
      // that survived the database would be destroyed at the last step.
      return JSON.stringify(set, null, 2);
    },
  };
}
