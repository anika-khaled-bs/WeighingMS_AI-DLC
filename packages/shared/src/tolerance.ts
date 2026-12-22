/**
 * Tolerance evaluation — FR-18.
 *
 * This is the product's core safety rule. Everything else supports it: a weighing may
 * only be confirmed when its zone is `ok`, and that decision is made server-side
 * (boundary B5), never in the browser.
 *
 * The four-zone rule comes from the prototype's `zone()` (lines 729–735), which is
 * BEHAVIOUR and therefore authoritative — unlike its invented seed data.
 *
 * See ddd-01-domain-model.md invariants T-1 … T-5.
 */
import {
  add,
  greaterThan,
  greaterThanOrEqual,
  subtract,
  times,
  type Quantity,
  type Unit,
} from './quantity.js';

/**
 * Where a reading falls relative to its band.
 *
 * `near` is a PRESENTATION CUE ONLY. It has no source in the brief — inherited from
 * the prototype and recorded as a known gap at Checkpoint 2 — and must never affect
 * a control's enabled state (Finding 4.2, invariant T-4). Only `ok` permits
 * confirmation.
 */
export type ToleranceZone = 'over' | 'ok' | 'near' | 'under';

export interface ToleranceBand<U extends Unit = Unit> {
  readonly target: Quantity<U>;
  /**
   * Permitted deviation either side of target.
   *
   * DATA ON THE COMPONENT, never a percentage derived from target. The seed
   * tolerances are not a consistent fraction — 6.0/1240.0 is 0.48% while 0.5/94.0 is
   * 0.53% — so deriving them would corrupt the targets.
   */
  readonly tolerance: Quantity<U>;
}

/**
 * Fraction of target at or above which an under-tolerance reading is `near` rather
 * than `under`. From the prototype: `actual >= target * 0.9`.
 */
const NEAR_FRACTION = '0.9';

export function band<U extends Unit>(
  target: Quantity<U>,
  tolerance: Quantity<U>,
): ToleranceBand<U> {
  return { target, tolerance };
}

/** Lower bound, inclusive (T-1). */
export function bandMin<U extends Unit>(b: ToleranceBand<U>): Quantity<U> {
  return subtract(b.target, b.tolerance);
}

/** Upper bound, inclusive (T-1). */
export function bandMax<U extends Unit>(b: ToleranceBand<U>): Quantity<U> {
  return add(b.target, b.tolerance);
}

/** The `near`/`under` boundary — `target × 0.9`, exact. */
export function nearThreshold<U extends Unit>(b: ToleranceBand<U>): Quantity<U> {
  return times(b.target, NEAR_FRACTION);
}

/**
 * Evaluate which zone a reading falls in.
 *
 * ⚠️  MUST be called with the UNROUNDED reading (T-3, I-4). `94.549 g` displays as
 * `94.5` and would appear inside a `94.0 ± 0.5` band; the unrounded value is outside
 * it. Display must never decide a verdict.
 *
 * Evaluation order is load-bearing (T-2): the regions share edges, and testing
 * `over` first with a STRICT comparison is what makes `target + tolerance` exactly
 * resolve to `ok` rather than `over`.
 *
 * The band is `ToleranceBand<NoInfer<U>>` for the same reason the kernel's binary
 * operations are: `ToleranceBand<U>` is covariant in `U`, so without it TypeScript
 * widens to `'g' | 'kg'` and evaluating a gram reading against a kilogram band
 * compiles cleanly. This is the second time that covariance has bitten; the
 * type-level assertion in the test file is what caught it both times.
 */
export function evaluateZone<U extends Unit>(
  reading: Quantity<U>,
  b: ToleranceBand<NoInfer<U>>,
): ToleranceZone {
  if (greaterThan(reading, bandMax(b))) {
    return 'over';
  }
  if (greaterThanOrEqual(reading, bandMin(b))) {
    return 'ok';
  }
  if (greaterThanOrEqual(reading, nearThreshold(b))) {
    return 'near';
  }
  return 'under';
}

/**
 * Whether a reading may be confirmed.
 *
 * `near` deliberately returns false. It is a colour cue; treating it as acceptable
 * would silently widen every tolerance band in the product by 10% of target.
 */
export function isWithinTolerance<U extends Unit>(
  reading: Quantity<U>,
  b: ToleranceBand<NoInfer<U>>,
): boolean {
  return evaluateZone(reading, b) === 'ok';
}

/** Display ordering only. Not a magnitude comparison between zones. */
export function zoneSeverity(zone: ToleranceZone): number {
  return { ok: 0, near: 1, under: 2, over: 3 }[zone];
}
