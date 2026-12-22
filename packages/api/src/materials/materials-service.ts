import {
  greaterThan,
  isNegative,
  quantity,
  subtract,
  times,
  toDecimalString,
  zero,
  type Quantity,
  type Unit,
} from '@weighingms/shared';
import type { Db } from '../db/connection.js';
import type { AuditLog } from '../audit/audit-log.js';
import type { CachedComponent, RecipeCache } from '../orgatex/recipe-cache.js';
import { matchesComponent, type Classifier } from '../scanner/classify.js';

/**
 * Recipe materials — FR-07 identity, FR-08 lot, FR-09 container, FR-10 tare.
 *
 * These four are the **preconditions** for weighing. Each is a gate, not a warning:
 * a dismissible prompt is not verification, and FR-07 is written as a prohibition.
 */

export type MaterialGap =
  | 'NOT_VERIFIED'
  | 'NO_LOT'
  | 'NO_CONTAINER'
  | 'NO_TARE';

export interface ComponentState {
  readonly componentId: string;
  readonly verifiedCode: string | undefined;
  readonly lotId: string | undefined;
  readonly lotEntry: 'scan' | 'manual' | undefined;
  readonly containerId: string | undefined;
  readonly containerEntry: 'scan' | 'manual' | undefined;
  readonly masterTare: Quantity | undefined;
  readonly measuredTare: Quantity | undefined;
  /** Everything still missing before this component may be confirmed. */
  readonly gaps: readonly MaterialGap[];
}

export type VerifyResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'WRONG_MATERIAL' | 'NOT_A_DYESTUFF' | 'UNKNOWN_COMPONENT';
      /** Both named, so the operator knows what to put back and what to fetch. */
      readonly expected?: string;
      readonly scanned?: string;
    };

export interface TareOutcome {
  readonly ok: true;
  readonly masterTare: Quantity;
  readonly measuredTare: Quantity;
  /** True when measured and master differ enough to suggest the wrong container. */
  readonly discrepancy: boolean;
}

interface StateRow {
  readonly component_id: string;
  readonly verified_code: string | null;
  readonly lot_id: string | null;
  readonly lot_entry: string | null;
  readonly container_id: string | null;
  readonly container_entry: string | null;
  readonly master_tare_qty: string | null;
  readonly measured_tare_qty: string | null;
}

/**
 * Tolerated difference between the container's master tare and what the scale
 * actually reports, as a fraction of the master value.
 *
 * Configuration, because the acceptable variance depends on container type and FCI
 * has not specified it. 2% of a 1.850 kg drum is 37 g — enough to catch the wrong
 * container, loose enough to ignore dust and residue.
 */
const TARE_DISCREPANCY_FRACTION = '0.02';

export interface MaterialsService {
  componentsFor(batchId: string): readonly CachedComponent[];
  state(batchId: string, componentId: string): ComponentState;
  verifyIdentity(
    batchId: string,
    componentId: string,
    scannedPayload: string,
    operatorId: string,
  ): VerifyResult;
  captureLot(
    batchId: string,
    componentId: string,
    lotId: string,
    entry: 'scan' | 'manual',
    operatorId: string,
  ): { ok: true } | { ok: false; reason: 'UNKNOWN_LOT_FORMAT' };
  identifyContainer(
    batchId: string,
    componentId: string,
    containerId: string,
    entry: 'scan' | 'manual',
    operatorId: string,
  ): { ok: true } | { ok: false; reason: 'WRONG_CONTAINER' | 'CONTAINER_IN_USE' };
  applyTare(
    batchId: string,
    componentId: string,
    measuredTareQty: string,
    operatorId: string,
  ): TareOutcome | { ok: false; reason: 'NO_CONTAINER' | 'NO_MASTER_TARE' };
}

export function createMaterialsService(
  db: Db,
  recipes: RecipeCache,
  classifier: Classifier,
  audit: AuditLog,
): MaterialsService {
  const upsert = db.prepare<[string, string], unknown>(
    'INSERT INTO component_state (batch_id, component_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
  );
  const selectState = db.prepare<[string, string], StateRow>(
    'SELECT * FROM component_state WHERE batch_id = ? AND component_id = ?',
  );
  const setVerified = db.prepare<[string, string, string, string], unknown>(
    'UPDATE component_state SET verified_code = ?, verified_at = ? WHERE batch_id = ? AND component_id = ?',
  );
  const setLot = db.prepare<[string, string, string, string], unknown>(
    'UPDATE component_state SET lot_id = ?, lot_entry = ? WHERE batch_id = ? AND component_id = ?',
  );
  const setContainer = db.prepare<[string, string, string, string], unknown>(
    'UPDATE component_state SET container_id = ?, container_entry = ? WHERE batch_id = ? AND component_id = ?',
  );
  const setTare = db.prepare<[string, string, string, string, string], unknown>(
    'UPDATE component_state SET master_tare_qty = ?, measured_tare_qty = ?, tare_applied_at = ? WHERE batch_id = ? AND component_id = ?',
  );
  const containerUsedBy = db.prepare<[string, string, string], { component_id: string }>(
    'SELECT component_id FROM component_state WHERE batch_id = ? AND container_id = ? AND component_id != ?',
  );

  function componentOf(batchId: string, componentId: string): CachedComponent | undefined {
    const recipe = recipes.read(batchId);
    return recipe.ok
      ? recipe.recipe.components.find((c) => c.componentId === componentId)
      : undefined;
  }

  function ensureRow(batchId: string, componentId: string): StateRow {
    upsert.run(batchId, componentId);
    const row = selectState.get(batchId, componentId);
    if (row === undefined) throw new Error('component state vanished after insert');
    return row;
  }

  function toState(row: StateRow, component: CachedComponent | undefined): ComponentState {
    const gaps: MaterialGap[] = [];
    if (row.verified_code === null) gaps.push('NOT_VERIFIED');
    if (row.lot_id === null) gaps.push('NO_LOT');
    if (row.container_id === null) gaps.push('NO_CONTAINER');
    if (row.measured_tare_qty === null) gaps.push('NO_TARE');

    const unit = component?.unit ?? 'g';
    return {
      componentId: row.component_id,
      verifiedCode: row.verified_code ?? undefined,
      lotId: row.lot_id ?? undefined,
      lotEntry: (row.lot_entry as 'scan' | 'manual' | null) ?? undefined,
      containerId: row.container_id ?? undefined,
      containerEntry: (row.container_entry as 'scan' | 'manual' | null) ?? undefined,
      masterTare:
        row.master_tare_qty === null ? undefined : quantity(row.master_tare_qty, unit),
      measuredTare:
        row.measured_tare_qty === null ? undefined : quantity(row.measured_tare_qty, unit),
      gaps,
    };
  }

  return {
    componentsFor(batchId: string): readonly CachedComponent[] {
      const recipe = recipes.read(batchId);
      return recipe.ok ? recipe.recipe.components : [];
    },

    state(batchId: string, componentId: string): ComponentState {
      return toState(ensureRow(batchId, componentId), componentOf(batchId, componentId));
    },

    verifyIdentity(batchId, componentId, scannedPayload, operatorId): VerifyResult {
      const component = componentOf(batchId, componentId);
      if (component === undefined) {
        return { ok: false, reason: 'UNKNOWN_COMPONENT' };
      }

      const scan = classifier.classify(scannedPayload);
      if (!scan.ok || scan.id.kind !== 'dyestuff') {
        audit.append({
          eventType: 'IDENTITY_VERIFICATION_FAILED',
          actorId: operatorId,
          batchId,
          componentId,
          detail: { reason: 'NOT_A_DYESTUFF', expected: component.code },
        });
        return { ok: false, reason: 'NOT_A_DYESTUFF', expected: component.code };
      }

      // Keys on CODE, never the component id prefix. DYE-4471-B carries code
      // DYE-1180 while DYE-4471-Y carries DYE-4471 — prefix matching accepts the
      // wrong material, and the operator cannot see the difference.
      if (!matchesComponent(scan.id, component)) {
        // A wrong-dye attempt is exactly what quality will ask about later.
        audit.append({
          eventType: 'IDENTITY_VERIFICATION_FAILED',
          actorId: operatorId,
          batchId,
          componentId,
          detail: {
            reason: 'WRONG_MATERIAL',
            expected: component.code,
            scanned: scan.id.value,
          },
        });
        return {
          ok: false,
          reason: 'WRONG_MATERIAL',
          expected: component.code,
          scanned: scan.id.value,
        };
      }

      ensureRow(batchId, componentId);
      setVerified.run(component.code, new Date().toISOString(), batchId, componentId);
      audit.append({
        eventType: 'IDENTITY_VERIFIED',
        actorId: operatorId,
        batchId,
        componentId,
        detail: { code: component.code },
      });
      return { ok: true };
    },

    captureLot(batchId, componentId, lotId, entry, operatorId) {
      if (lotId.trim().length === 0) {
        return { ok: false, reason: 'UNKNOWN_LOT_FORMAT' };
      }
      ensureRow(batchId, componentId);
      setLot.run(lotId.trim(), entry, batchId, componentId);

      if (entry === 'manual') {
        // Manual entry is the weak point: a typed lot can be wrong in ways a
        // scanned one cannot. Audited so a later recall can see which lots were
        // keyed by hand.
        audit.append({
          eventType: 'LOT_CAPTURED_MANUALLY',
          actorId: operatorId,
          batchId,
          componentId,
          detail: { lotId: lotId.trim() },
        });
      }
      return { ok: true };
    },

    identifyContainer(batchId, componentId, containerId, entry, operatorId) {
      const component = componentOf(batchId, componentId);
      const normalised = containerId.trim().toUpperCase();

      if (component !== undefined && component.containerId.toUpperCase() !== normalised) {
        return { ok: false, reason: 'WRONG_CONTAINER' };
      }

      const inUse = containerUsedBy.get(batchId, normalised, componentId);
      if (inUse !== undefined) {
        // Silent reassignment would misattribute tare between components.
        return { ok: false, reason: 'CONTAINER_IN_USE' };
      }

      ensureRow(batchId, componentId);
      setContainer.run(normalised, entry, batchId, componentId);
      audit.append({
        eventType: 'CONTAINER_IDENTIFIED',
        actorId: operatorId,
        batchId,
        componentId,
        detail: { containerId: normalised, entry },
      });
      return { ok: true };
    },

    applyTare(batchId, componentId, measuredTareQty, operatorId) {
      const component = componentOf(batchId, componentId);
      const row = ensureRow(batchId, componentId);

      if (row.container_id === null) {
        return { ok: false, reason: 'NO_CONTAINER' };
      }
      if (component === undefined) {
        return { ok: false, reason: 'NO_MASTER_TARE' };
      }

      const masterTare = component.tare;
      const measuredTare = quantity(measuredTareQty, component.unit);

      // BOTH values are recorded. One alone cannot distinguish a wrong container
      // from a drifting scale, and that distinction is what makes a later
      // discrepancy diagnosable.
      const masterTareQty = toDecimalString(masterTare);
      setTare.run(
        masterTareQty,
        measuredTareQty,
        new Date().toISOString(),
        batchId,
        componentId,
      );

      // A measured tare materially off the master value usually means the wrong
      // container is on the pan — which is exactly what identifying it was for.
      const difference = absoluteDifference(measuredTare, masterTare);
      const tolerated = times(masterTare, TARE_DISCREPANCY_FRACTION);
      const discrepancy = greaterThan(difference, tolerated);

      audit.append({
        eventType: 'TARE_APPLIED',
        actorId: operatorId,
        batchId,
        componentId,
        detail: { masterTareQty, measuredTareQty, discrepancy },
      });

      return { ok: true, masterTare, measuredTare, discrepancy };
    },
  };
}

/**
 * Absolute difference between two quantities of the same unit.
 *
 * The kernel has no `abs` — it has no need for one — so it is expressed here as a
 * subtraction from zero, which is exact.
 */
function absoluteDifference<U extends Unit>(
  a: Quantity<U>,
  b: Quantity<U>,
): Quantity<U> {
  const difference = subtract(a, b);
  return isNegative(difference) ? subtract(zero(difference.unit), difference) : difference;
}
