import { randomUUID } from 'node:crypto';
import {
  band,
  bandMax,
  bandMin,
  evaluateZone,
  isOverTolerance,
  quantity,
  remaining,
  surplus,
  toDecimalString,
  type Quantity,
  type ToleranceZone,
} from '@weighingms/shared';
import type { Db } from '../db/connection.js';
import type { AuditLog } from '../audit/audit-log.js';
import type { MaterialsService } from '../materials/materials-service.js';
import type { ScaleService } from '../scale/scale-service.js';
import type { CachedComponent } from '../orgatex/recipe-cache.js';

/**
 * The weighing session — FR-16, FR-17, FR-20, FR-21, FR-22, FR-23, FR-24.
 *
 * **This is the station as a domain, not a screen.** The rules here are what make
 * the product more than a form over a scale.
 */

export type ComponentProgress = 'pending' | 'active' | 'done';

export interface WeighView {
  readonly componentId: string;
  readonly name: string;
  readonly code: string;
  readonly colour: string;
  readonly unit: 'g' | 'kg';
  readonly targetQty: string;
  readonly toleranceQty: string;
  readonly bandMinQty: string;
  readonly bandMaxQty: string;
  /** Presentation parameter, NOT scale capacity (Finding 10.5). */
  readonly axisMax: string;
  readonly scaleId: string;
  readonly lotId: string | undefined;
  readonly containerId: string | undefined;

  /** Undefined when no live reading is available — never a stale value. */
  readonly liveQty: string | undefined;
  readonly zone: ToleranceZone | undefined;
  readonly remainingQty: string | undefined;
  readonly surplusQty: string | undefined;
  readonly overDose: boolean;

  /** Everything preventing confirmation right now. Empty means confirmable. */
  readonly blockers: readonly ConfirmBlocker[];
}

/**
 * Why confirmation is refused.
 *
 * Each has its own value. A single "cannot confirm" would leave the operator with
 * no idea what to fix.
 */
export type ConfirmBlocker =
  | 'NO_ACTIVE_COMPONENT'
  | 'NOT_VERIFIED'
  | 'NO_LOT'
  | 'NO_CONTAINER'
  | 'NO_TARE'
  | 'SCALE_DISCONNECTED'
  | 'SCALE_UNCALIBRATED'
  | 'SCALE_UNSTABLE'
  | 'SCALE_OVER_RANGE'
  | 'OUT_OF_TOLERANCE'
  | 'ALREADY_CONFIRMED';

export interface WeighingRecord {
  readonly recordId: string;
  readonly batchId: string;
  readonly componentId: string;
  readonly dyestuffCode: string;
  readonly componentName: string;
  readonly lotId: string;
  readonly containerId: string;
  readonly targetQty: string;
  readonly toleranceQty: string;
  readonly actualQty: string;
  readonly tareQty: string;
  readonly unit: 'g' | 'kg';
  readonly zone: ToleranceZone;
  readonly overridden: boolean;
  readonly overrideBy: string | undefined;
  readonly overrideReason: string | undefined;
  readonly scaleId: string;
  readonly inCalibration: boolean;
  readonly operatorId: string;
  readonly recordedAt: string;
}

export type ConfirmResult =
  | { readonly ok: true; readonly record: WeighingRecord; readonly batchComplete: boolean }
  | { readonly ok: false; readonly blockers: readonly ConfirmBlocker[] };

export interface Override {
  readonly supervisorId: string;
  readonly reason: string;
}

interface RecordRow {
  readonly record_id: string;
  readonly batch_id: string;
  readonly component_id: string;
  readonly dyestuff_code: string;
  readonly component_name: string;
  readonly lot_id: string;
  readonly container_id: string;
  readonly target_qty: string;
  readonly tolerance_qty: string;
  readonly actual_qty: string;
  readonly tare_qty: string;
  readonly unit: string;
  readonly zone: string;
  readonly overridden: number;
  readonly override_by: string | null;
  readonly override_reason: string | null;
  readonly scale_id: string;
  readonly in_calibration: number;
  readonly operator_id: string;
  readonly recorded_at: string;
}

export interface WeighingSession {
  /** The component the operator is on, or undefined when the batch is done. */
  activeComponent(batchId: string): CachedComponent | undefined;
  progress(batchId: string): ReadonlyMap<string, ComponentProgress>;
  view(batchId: string): WeighView | undefined;
  /**
   * Confirm the live reading.
   *
   * `override` is required when the reading is out of tolerance; it must come from
   * a completed supervisor step-up (unit 006).
   */
  confirm(
    batchId: string,
    operatorId: string,
    override?: Override,
  ): ConfirmResult;
  quit(batchId: string, operatorId: string): { ok: boolean };
  recordsFor(batchId: string): readonly WeighingRecord[];
  isComplete(batchId: string): boolean;
}

export function createWeighingSession(
  db: Db,
  materials: MaterialsService,
  scales: ScaleService,
  audit: AuditLog,
): WeighingSession {
  const insertRecord = db.prepare<
    [
      string, string, string, string, string, string, string,
      string, string, string, string, string, string,
      number, string | null, string | null,
      string, number, string, string,
    ],
    unknown
  >(`
    INSERT INTO weighing_record (
      record_id, batch_id, component_id, dyestuff_code, component_name, lot_id, container_id,
      target_qty, tolerance_qty, actual_qty, tare_qty, unit, zone,
      overridden, override_by, override_reason,
      scale_id, in_calibration, operator_id, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const activeRecords = db.prepare<[string], RecordRow>(
    'SELECT * FROM weighing_record WHERE batch_id = ? AND superseded_by IS NULL ORDER BY recorded_at',
  );
  const recordFor = db.prepare<[string, string], RecordRow>(
    'SELECT * FROM weighing_record WHERE batch_id = ? AND component_id = ? AND superseded_by IS NULL',
  );

  function toRecord(row: RecordRow): WeighingRecord {
    return {
      recordId: row.record_id,
      batchId: row.batch_id,
      componentId: row.component_id,
      dyestuffCode: row.dyestuff_code,
      componentName: row.component_name,
      lotId: row.lot_id,
      containerId: row.container_id,
      targetQty: row.target_qty,
      toleranceQty: row.tolerance_qty,
      actualQty: row.actual_qty,
      tareQty: row.tare_qty,
      unit: row.unit as 'g' | 'kg',
      zone: row.zone as ToleranceZone,
      overridden: row.overridden === 1,
      overrideBy: row.override_by ?? undefined,
      overrideReason: row.override_reason ?? undefined,
      scaleId: row.scale_id,
      inCalibration: row.in_calibration === 1,
      operatorId: row.operator_id,
      recordedAt: row.recorded_at,
    };
  }

  function progressMap(batchId: string): Map<string, ComponentProgress> {
    const confirmed = new Set(activeRecords.all(batchId).map((r) => r.component_id));
    const components = materials.componentsFor(batchId);
    const map = new Map<string, ComponentProgress>();
    let activeAssigned = false;

    // Progression follows the MES sequence, which `componentsFor` already honours.
    // The first unconfirmed component is active; the rest are pending.
    for (const c of components) {
      if (confirmed.has(c.componentId)) {
        map.set(c.componentId, 'done');
      } else if (!activeAssigned) {
        map.set(c.componentId, 'active');
        activeAssigned = true;
      } else {
        map.set(c.componentId, 'pending');
      }
    }
    return map;
  }

  /**
   * The scale this station will weigh the component on — **D-04**.
   *
   * The recipe carries a `scaleId`, but which physical scale is bolted to THIS
   * station is not something the MES can know. D-04 selects the smallest-capacity
   * scale whose capacity clears the target, which reproduces the recipe's
   * assignment for the seed data while inventing no threshold.
   *
   * The MES value is the fallback, used only when selection cannot run at all —
   * an empty registry, or no scale in the component's unit that fits. Falling
   * back silently is what hid the fact that selection was never wired: the
   * recipe's value always looked right, so nobody noticed nothing was choosing
   * it. A disagreement is therefore audited by `scaleFor`'s callers rather than
   * swallowed.
   */
  function scaleFor(component: CachedComponent): string {
    const routed = scales.routeComponent(component.target, component.tare);
    return routed.ok ? routed.scaleId : component.scaleId;
  }

  function activeOf(batchId: string): CachedComponent | undefined {
    const map = progressMap(batchId);
    return materials
      .componentsFor(batchId)
      .find((c) => map.get(c.componentId) === 'active');
  }

  /**
   * Everything preventing confirmation.
   *
   * A conjunction, evaluated in full rather than short-circuited: the operator is
   * told everything that is wrong, not the first thing.
   */
  function blockersFor(
    batchId: string,
    component: CachedComponent | undefined,
    live: Quantity | undefined,
    zone: ToleranceZone | undefined,
    allowOutOfTolerance: boolean,
  ): ConfirmBlocker[] {
    if (component === undefined) return ['NO_ACTIVE_COMPONENT'];

    const blockers: ConfirmBlocker[] = [];

    if (recordFor.get(batchId, component.componentId) !== undefined) {
      return ['ALREADY_CONFIRMED'];
    }

    // Material preconditions (unit 008). Each is a gate, not a warning.
    for (const gap of materials.state(batchId, component.componentId).gaps) {
      blockers.push(gap);
    }

    // Device preconditions (unit 004). Fail closed: no reading means the station
    // cannot see a weight and must not record one.
    const block = scales.blockingReason(scaleFor(component));
    if (block !== undefined && block.kind !== 'NO_SUITABLE_SCALE') {
      blockers.push(block.kind);
    }

    if (live === undefined || zone === undefined) {
      if (!blockers.includes('SCALE_DISCONNECTED')) blockers.push('SCALE_DISCONNECTED');
    } else if (zone !== 'ok' && !allowOutOfTolerance) {
      // `near` is a colour cue only and does NOT permit confirmation. Treating it
      // as acceptable would silently widen every band by 10% of target.
      blockers.push('OUT_OF_TOLERANCE');
    }

    return blockers;
  }

  return {
    activeComponent(batchId: string): CachedComponent | undefined {
      return activeOf(batchId);
    },

    progress(batchId: string): ReadonlyMap<string, ComponentProgress> {
      return progressMap(batchId);
    },

    view(batchId: string): WeighView | undefined {
      const component = activeOf(batchId);
      if (component === undefined) return undefined;

      const b = band(component.target, component.tolerance);
      const state = materials.state(batchId, component.componentId);
      const latest = scales.latest();

      const live =
        latest !== undefined && latest.reading.scaleId === scaleFor(component)
          ? quantity(latest.reading.netQty, component.unit)
          : undefined;

      // Evaluated on the UNROUNDED value. Display must never decide a verdict.
      const zone = live === undefined ? undefined : evaluateZone(live, b);
      const overDose = live !== undefined && isOverTolerance(live, b);

      return {
        componentId: component.componentId,
        name: component.name,
        code: component.code,
        colour: component.colour,
        unit: component.unit,
        targetQty: toDecimalString(component.target),
        toleranceQty: toDecimalString(component.tolerance),
        bandMinQty: toDecimalString(bandMin(b)),
        bandMaxQty: toDecimalString(bandMax(b)),
        axisMax: component.axisMax,
        scaleId: scaleFor(component),
        lotId: state.lotId,
        containerId: state.containerId,
        liveQty: live === undefined ? undefined : toDecimalString(live),
        zone,
        remainingQty:
          live === undefined ? undefined : toDecimalString(remaining(component.target, live)),
        // The surplus FIGURE depends on the Step 24 convention; whether there IS
        // an overshoot does not. Only the figure is affected by that open item.
        surplusQty: live === undefined ? undefined : toDecimalString(surplus(live, b)),
        overDose,
        blockers: blockersFor(batchId, component, live, zone, false),
      };
    },

    confirm(batchId, operatorId, override): ConfirmResult {
      const component = activeOf(batchId);
      const latest = scales.latest();
      const live =
        component !== undefined &&
        latest !== undefined &&
        latest.reading.scaleId === scaleFor(component)
          ? quantity(latest.reading.netQty, component.unit)
          : undefined;

      const b =
        component === undefined ? undefined : band(component.target, component.tolerance);
      const zone = live === undefined || b === undefined ? undefined : evaluateZone(live, b);

      // Re-evaluated HERE, at processing time, not trusted from the rendered view.
      // A reading that left tolerance between the press and the handler must not
      // be authorised by a stale projection.
      const blockers = blockersFor(
        batchId,
        component,
        live,
        zone,
        override !== undefined,
      );

      if (blockers.length > 0 || component === undefined || live === undefined || zone === undefined) {
        return { ok: false, blockers: blockers.length > 0 ? blockers : ['NO_ACTIVE_COMPONENT'] };
      }

      const state = materials.state(batchId, component.componentId);
      const reading = latest?.reading;
      const recordId = randomUUID();
      const recordedAt = new Date().toISOString();

      // Durable BEFORE acknowledging. Telling an operator "confirmed" and losing
      // it is the worst available failure, so the write and its audit commit
      // together — an unaudited confirmation must not be reported as confirmed.
      db.transaction(() => {
        insertRecord.run(
          recordId,
          batchId,
          component.componentId,
          component.code,
          component.name,
          state.lotId ?? '',
          state.containerId ?? '',
          toDecimalString(component.target),
          toDecimalString(component.tolerance),
          toDecimalString(live),
          state.measuredTare === undefined ? '0' : toDecimalString(state.measuredTare),
          component.unit,
          zone,
          override === undefined ? 0 : 1,
          override?.supervisorId ?? null,
          override?.reason ?? null,
          scaleFor(component),
          reading?.inCalibration === true ? 1 : 0,
          operatorId,
          recordedAt,
        );

        audit.append({
          eventType: 'COMPONENT_CONFIRMED',
          actorId: operatorId,
          batchId,
          componentId: component.componentId,
          subject: component.name,
          detail: {
            actualQty: toDecimalString(live),
            unit: component.unit,
            zone,
            overridden: override !== undefined,
            scaleId: scaleFor(component),
          },
        });

        if (override !== undefined) {
          audit.append({
            eventType: 'TOLERANCE_OVERRIDDEN',
            actorId: override.supervisorId,
            actorRole: 'supervisor',
            batchId,
            componentId: component.componentId,
            detail: {
              reason: override.reason,
              authorisedOperator: operatorId,
              actualQty: toDecimalString(live),
              toleranceMaxQty: toDecimalString(bandMax(band(component.target, component.tolerance))),
              zone,
            },
          });
        }
      })();

      const row = recordFor.get(batchId, component.componentId);
      if (row === undefined) throw new Error('record vanished after confirmation');

      // Progression: the next unconfirmed component becomes active automatically.
      const stillPending = [...progressMap(batchId).values()].some((p) => p !== 'done');
      return { ok: true, record: toRecord(row), batchComplete: !stillPending };
    },

    quit(batchId, operatorId) {
      const component = activeOf(batchId);
      if (component === undefined) return { ok: false };

      if (recordFor.get(batchId, component.componentId) !== undefined) {
        // A confirmed component cannot be quit. Use a correction (DR-02).
        return { ok: false };
      }

      // Nothing is recorded, because nothing was confirmed — that is the value of
      // quitting. Per-component state is reset so verification, lot, container and
      // tare must all be re-established: a carried-over verification would let the
      // next attempt be weighed without its own identity check.
      db.prepare(
        'DELETE FROM component_state WHERE batch_id = ? AND component_id = ?',
      ).run(batchId, component.componentId);

      audit.append({
        eventType: 'COMPONENT_QUIT',
        actorId: operatorId,
        batchId,
        componentId: component.componentId,
        subject: component.name,
      });
      return { ok: true };
    },

    recordsFor(batchId: string): readonly WeighingRecord[] {
      return activeRecords.all(batchId).map(toRecord);
    },

    isComplete(batchId: string): boolean {
      const components = materials.componentsFor(batchId);
      if (components.length === 0) return false;
      const confirmed = new Set(activeRecords.all(batchId).map((r) => r.component_id));
      return components.every((c) => confirmed.has(c.componentId));
    },
  };
}
