import { Dec } from './decimal-config.js';

/**
 * Units of measure for quantities.
 *
 * A closed enumeration, per the Stage 1 domain model: an unknown unit is a data
 * error, not something to coerce. The brief's glossary (§16) names only mass units
 * for this build.
 */
export const UNITS = ['g', 'kg'] as const;

export type Unit = (typeof UNITS)[number];

export function isUnit(value: string): value is Unit {
  return (UNITS as readonly string[]).includes(value);
}

/**
 * Display precision per unit — FR-13.
 *
 * Held as data so a third unit is a data change rather than a release. Matches the
 * prototype's `dp()` (customize-weighing-station.html line 741), which is BEHAVIOUR
 * and therefore authoritative, unlike its invented seed data.
 *
 * This governs DISPLAY only. Stored and computed values keep full precision — see
 * invariant I-4.
 */
const DECIMAL_PLACES: Readonly<Record<Unit, number>> = Object.freeze({
  g: 1,
  kg: 3,
});

export function decimalPlacesFor(unit: Unit): number {
  return DECIMAL_PLACES[unit];
}

/**
 * Conversion factors, expressed as MULTIPLIERS rather than divisors.
 *
 * This is deliberate. `times` is exact in decimal arithmetic and never consults the
 * configured precision; `div` can. Multiplying by '0.001' rather than dividing by
 * 1000 means conversion satisfies invariant I-5 (exact round-trip) independently of
 * the precision pinned in ADR-2 — so a future change to that value cannot silently
 * perturb unit conversion.
 */
const FACTORS: Readonly<Record<Unit, Readonly<Record<Unit, string>>>> = Object.freeze({
  g: Object.freeze({ g: '1', kg: '0.001' }),
  kg: Object.freeze({ g: '1000', kg: '1' }),
});

export function conversionFactor(from: Unit, to: Unit): InstanceType<typeof Dec> {
  // Safe: both keys are Unit, and FACTORS is total over Unit × Unit.
  const factor = FACTORS[from][to];
  return new Dec(factor);
}
