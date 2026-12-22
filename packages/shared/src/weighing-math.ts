/**
 * Scale selection (FR-12) and the remaining / surplus arithmetic (FR-17, part of
 * FR-22).
 *
 * Pure rules. The capacity registry is passed IN rather than read, so the kernel
 * stays free of I/O — the registry itself lives in `004-scale-integration`.
 */
import {
  add,
  compare,
  greaterThan,
  isNegative,
  subtract,
  zero,
  type Quantity,
  type Unit,
} from './quantity.js';
import { bandMax, type ToleranceBand } from './tolerance.js';

// ---------------------------------------------------------------------------
// Scale selection — FR-12, decision D-04
// ---------------------------------------------------------------------------

export interface ScaleCapability<U extends Unit = Unit> {
  readonly scaleId: string;
  readonly label: string;
  /** Physical instrument capacity. NOT the progress bar's axis maximum. */
  readonly capacity: Quantity<U>;
  readonly resolution: Quantity<U>;
}

export type ScaleSelection<U extends Unit> =
  | { readonly ok: true; readonly scale: ScaleCapability<U> }
  | { readonly ok: false; readonly reason: 'NO_SUITABLE_SCALE' | 'EMPTY_REGISTRY' };

/**
 * Select the scale for a component.
 *
 * **D-04: the smallest scale whose capacity covers the gross load.** Smallest-fit
 * maximises resolution at the tolerance band, which is what the whole product
 * depends on — Yellow RGB's ±0.5 g band is unmeasurable on a 32 kg floor scale.
 *
 * The test is **gross**: `target + tare`. Tare is material, not bookkeeping — the
 * D-03 drum alone is 1.850 kg against a 24.000 kg target.
 *
 * Total: every input yields a defined result, including an empty registry.
 */
export function selectScale<U extends Unit>(
  target: Quantity<U>,
  tare: Quantity<NoInfer<U>>,
  registry: readonly ScaleCapability<NoInfer<U>>[],
): ScaleSelection<U> {
  if (registry.length === 0) {
    return { ok: false, reason: 'EMPTY_REGISTRY' };
  }

  const grossLoad = add(target, tare);

  const fitting = registry.filter(
    (scale) => compare(grossLoad, scale.capacity) <= 0, // inclusive: exactly at capacity fits
  );
  if (fitting.length === 0) {
    return { ok: false, reason: 'NO_SUITABLE_SCALE' };
  }

  // Smallest capacity wins. Ties break on scaleId so repeated runs agree — a
  // non-deterministic selection would make the scale badge flicker between loads.
  const sorted = [...fitting].sort((a, b) => {
    const byCapacity = compare(a.capacity, b.capacity);
    return byCapacity !== 0 ? byCapacity : a.scaleId.localeCompare(b.scaleId);
  });

  const chosen = sorted[0];
  if (chosen === undefined) {
    return { ok: false, reason: 'NO_SUITABLE_SCALE' };
  }
  return { ok: true, scale: chosen };
}

// ---------------------------------------------------------------------------
// Remaining — FR-17
// ---------------------------------------------------------------------------

/**
 * How much is still to go, **clamped at zero**.
 *
 * Matches the prototype's `Math.max(0, target − now)` (line 747), which is BEHAVIOUR
 * and therefore authoritative. Once the operator is past target they need surplus,
 * not a negative remaining — a readout showing "still to weigh: −2.4 g" is worse
 * than useless at a scale.
 */
export function remaining<U extends Unit>(
  target: Quantity<U>,
  current: Quantity<NoInfer<U>>,
): Quantity<U> {
  const difference = subtract(target, current);
  return isNegative(difference) ? zero(target.unit) : difference;
}

// ---------------------------------------------------------------------------
// Surplus — FR-22 (partial)
// ---------------------------------------------------------------------------

/**
 * How the surplus figure is measured.
 *
 * **DECIDED at Workbook Step 24 (D-13): `above-tolerance-max`** — the brief's
 * reading. Surplus is the amount above the *acceptable maximum*, not above target.
 *
 * The prototype computes `actual − target` (line 771); brief §16 says above the
 * tolerance maximum. For Yellow RGB at 96.4 g these give 2.4 g and **1.9 g**.
 *
 * The decisive case is a reading *inside* tolerance but above target: at 94.4 g
 * against 94.0 ± 0.5, the prototype's reading reports a 0.4 g surplus on a
 * perfectly acceptable weighing. That is noise on the operator's screen, and the
 * prototype's surplus panel is static markup that never recalculates — so there is
 * no evidence it was intended.
 *
 * The alternative remains implemented and tested so the decision is reversible by
 * changing one constant.
 */
export type SurplusConvention = 'above-target' | 'above-tolerance-max';

/**
 * The convention in force — **D-13, decided at Step 24**.
 *
 * No longer a placeholder. Where the brief and the prototype disagree the brief
 * governs, which is the same precedence settled at Checkpoint 2 for tare.
 */
export const SURPLUS_CONVENTION: SurplusConvention = 'above-tolerance-max';

/**
 * How far past acceptable the reading is, or zero if it is not past it.
 *
 * Confined to this one function so the Step 24 decision changes a single place.
 */
export function surplus<U extends Unit>(
  current: Quantity<U>,
  b: ToleranceBand<NoInfer<U>>,
  convention: SurplusConvention = SURPLUS_CONVENTION,
): Quantity<U> {
  const threshold = convention === 'above-target' ? b.target : bandMax(b);
  if (!greaterThan(current, threshold)) {
    return zero(current.unit);
  }
  return subtract(current, threshold);
}

/**
 * Whether the reading is past the acceptable maximum at all.
 *
 * Independent of the surplus convention: both conventions agree on *whether* there
 * is an overshoot, and disagree only on how it is measured. Deliberately separate so
 * the over-dose path (bolt 032) is not blocked by the Step 24 decision.
 */
export function isOverTolerance<U extends Unit>(
  current: Quantity<U>,
  b: ToleranceBand<NoInfer<U>>,
): boolean {
  return greaterThan(current, bandMax(b));
}
