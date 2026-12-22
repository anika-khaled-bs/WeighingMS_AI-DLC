/**
 * Quantity — the central value type of WeighingMS.
 *
 * NFR-16: "Weight arithmetic uses fixed-point decimal; floating point is not
 * permitted for quantities."
 *
 * A breach of NFR-16 is SILENT. The figure stays plausible, the batch completes, the
 * ticket prints, the MES accepts the posting. There is no checksum on a weight, no
 * second measurement, and no operator cross-check on the fourth decimal place. Where
 * an error cannot be detected after the fact, the only effective control is making it
 * unrepresentable — which is what this module is.
 *
 * See:
 *   - ADR-1 brand by wrapper, not intersection (no toNumber, no rounding but format)
 *   - ADR-2 scoped decimal.js configuration
 *   - ddd-01-domain-model.md invariants I-1 … I-7
 */
import { Dec } from './internal/decimal-config.js';
import { conversionFactor, decimalPlacesFor, type Unit } from './internal/units.js';

export { isUnit, type Unit } from './internal/units.js';

/**
 * Key for the wrapped decimal.
 *
 * NOT exported. A consumer cannot name this symbol, so the underlying decimal is
 * unreachable from outside this module — the "opaque" in opaque wrapper (ADR-1).
 *
 * A symbol key also means `JSON.stringify(q)` yields `{"unit":"g"}` with no amount.
 * That is a deliberate, loud failure: accidental serialisation produces visibly
 * incomplete output rather than a silently float-converted number. Use `format` to
 * serialise a quantity.
 */
const AMOUNT: unique symbol = Symbol('Quantity.amount');

/**
 * An exact decimal amount with a unit of measure.
 *
 * Generic over its unit so that mixing units fails to COMPILE rather than failing at
 * runtime (invariant I-6). A runtime check can be reached in production; a compile
 * error cannot.
 *
 * Binary operations take their second operand as `Quantity<NoInfer<U>>`. This is
 * load-bearing, not decoration: `Quantity<U>` is covariant in `U` (its only
 * U-typed member is a readonly field), so without `NoInfer` TypeScript widens the
 * inference to `Quantity<'g' | 'kg'>` and `add(grams, kilos)` compiles cleanly.
 * I-6 then silently does not hold. The type-level assertions in quantity.test.ts
 * are what catch this, and only because tsconfig.test.json typechecks them.
 *
 * Immutable: every operation returns a new Quantity. A mutable quantity would let a
 * formatter alter a value being recorded.
 */
export interface Quantity<U extends Unit = Unit> {
  readonly [AMOUNT]: InstanceType<typeof Dec>;
  readonly unit: U;
}

/** Outcome of a parse that is allowed to fail. */
export type ParseResult<U extends Unit> =
  | { readonly ok: true; readonly value: Quantity<U> }
  | { readonly ok: false; readonly error: string };

/**
 * Decimal strings only: optional sign, digits, optional fractional part.
 *
 * Deliberately rejects exponential notation ("1e3"), whitespace, "Infinity", "NaN",
 * hex, and the empty string. Parsing is the boundary where NFR-16 is most often
 * lost, because the wire format is text and the lazy conversion is one character
 * long.
 */
const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

/** Guards against a pathological input string reaching the decimal constructor. */
const MAX_INPUT_LENGTH = 64;

function wrap<U extends Unit>(amount: InstanceType<typeof Dec>, unit: U): Quantity<U> {
  return Object.freeze({ [AMOUNT]: amount, unit });
}

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------

/**
 * Construct a quantity from a decimal string.
 *
 * Takes a string, never a `number`: accepting a number would mean the value had
 * already been through IEEE-754 before this function could protect it. `0.1 + 0.2`
 * is wrong before it arrives.
 *
 * Throws on malformed input. Use `tryParse` where failure is expected.
 */
export function quantity<U extends Unit>(amount: string, unit: U): Quantity<U> {
  const result = tryParse(amount, unit);
  if (!result.ok) {
    throw new RangeError(`Invalid quantity "${amount}" ${unit}: ${result.error}`);
  }
  return result.value;
}

/** Alias of `quantity`, for call sites where the input is known to be external. */
export const parse = quantity;

/** Parse without throwing. Returns a typed result. */
export function tryParse<U extends Unit>(amount: string, unit: U): ParseResult<U> {
  if (typeof amount !== 'string') {
    return { ok: false, error: 'not a string' };
  }
  if (amount.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (amount.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: `longer than ${String(MAX_INPUT_LENGTH)} characters` };
  }
  if (!DECIMAL_STRING.test(amount)) {
    return {
      ok: false,
      error: 'not a plain decimal string (exponential notation is not accepted)',
    };
  }
  return { ok: true, value: wrap(new Dec(amount), unit) };
}

// ---------------------------------------------------------------------------
// Arithmetic — exact, unit-safe, total
// ---------------------------------------------------------------------------

/** Exact addition. Both operands must share a unit (I-6). */
export function add<U extends Unit>(a: Quantity<U>, b: Quantity<NoInfer<U>>): Quantity<U> {
  return wrap(a[AMOUNT].plus(b[AMOUNT]), a.unit);
}

/**
 * Exact subtraction. Both operands must share a unit (I-6).
 *
 * May return a negative quantity. That is intentional and is invariant I-7: a scale
 * below zero is a real condition, not an exceptional one. Clamping belongs to the
 * caller that needs it — "still to weigh" clamps at zero (bolt 003), a tare
 * discrepancy does not.
 */
export function subtract<U extends Unit>(
  a: Quantity<U>,
  b: Quantity<NoInfer<U>>,
): Quantity<U> {
  return wrap(a[AMOUNT].minus(b[AMOUNT]), a.unit);
}

/**
 * Three-way comparison. Both operands must share a unit (I-6).
 *
 * `coding-standards.md`: comparisons use this, never `<`, `>` or `===`. Relational
 * operators on quantities would coerce through IEEE-754, and `===` on two wrappers
 * compares object identity rather than value.
 */
export function compare<U extends Unit>(
  a: Quantity<U>,
  b: Quantity<NoInfer<U>>,
): -1 | 0 | 1 {
  return a[AMOUNT].cmp(b[AMOUNT]) as -1 | 0 | 1;
}

/** Value equality — `24 kg` equals `24.000 kg` (Stage 1: equality by value). */
export function equals<U extends Unit>(a: Quantity<U>, b: Quantity<NoInfer<U>>): boolean {
  return compare(a, b) === 0;
}

export function lessThan<U extends Unit>(a: Quantity<U>, b: Quantity<NoInfer<U>>): boolean {
  return compare(a, b) === -1;
}

export function greaterThan<U extends Unit>(
  a: Quantity<U>,
  b: Quantity<NoInfer<U>>,
): boolean {
  return compare(a, b) === 1;
}

export function lessThanOrEqual<U extends Unit>(
  a: Quantity<U>,
  b: Quantity<NoInfer<U>>,
): boolean {
  return compare(a, b) !== 1;
}

export function greaterThanOrEqual<U extends Unit>(
  a: Quantity<U>,
  b: Quantity<NoInfer<U>>,
): boolean {
  return compare(a, b) !== -1;
}

export function isZero(q: Quantity): boolean {
  return q[AMOUNT].isZero();
}

/** True for values strictly below zero. `-0` is zero, not negative. */
export function isNegative(q: Quantity): boolean {
  return q[AMOUNT].lt(0);
}

/** Additive identity in the given unit. */
export function zero<U extends Unit>(unit: U): Quantity<U> {
  return wrap(new Dec(0), unit);
}

/**
 * Multiply by an exact decimal factor given as a string.
 *
 * Added in bolt 002, which needs `target × 0.9` for the `near` threshold. ADR-1 left
 * multiply out because nothing in bolt 001 required it; that reason has expired.
 *
 * Safe to add where `divide` is not: decimal multiplication of two finite decimals is
 * exact and never consults the configured `precision`, so invariants I-1 and I-4
 * hold unchanged. Division can produce a recurring expansion and WOULD consult
 * precision, which is why it remains absent — per ADR-2, whoever adds it must first
 * justify the pinned value against real quantities.
 *
 * The factor is a string for the same reason amounts are: a `number` factor has
 * already been through IEEE-754 before it arrives.
 */
export function times<U extends Unit>(q: Quantity<U>, factor: string): Quantity<U> {
  if (!DECIMAL_STRING.test(factor)) {
    throw new RangeError(`Invalid factor "${factor}": not a plain decimal string`);
  }
  return wrap(q[AMOUNT].times(new Dec(factor)), q.unit);
}

// NOTE: divide is deliberately absent. See the note on `times` above.

// ---------------------------------------------------------------------------
// Conversion
// ---------------------------------------------------------------------------

/**
 * Convert between units. Exact and reversible in both directions (I-5).
 *
 * Multiplies by a factor rather than dividing, so the result never depends on the
 * configured precision. See internal/units.ts.
 */
export function convert<To extends Unit>(q: Quantity, to: To): Quantity<To> {
  if (q.unit === to) {
    return wrap(q[AMOUNT], to);
  }
  return wrap(q[AMOUNT].times(conversionFactor(q.unit, to)), to);
}

/**
 * Bring two quantities into a common unit for comparison.
 *
 * Returns both in `b`'s unit. Callers needing to compare across units must do so
 * explicitly through this; there is no implicit coercion anywhere (I-6).
 */
export function normalise<A extends Unit, B extends Unit>(
  a: Quantity<A>,
  b: Quantity<B>,
): readonly [Quantity<B>, Quantity<B>] {
  return [convert(a, b.unit), b];
}

// ---------------------------------------------------------------------------
// Formatting — the ONLY place rounding is permitted (I-4)
// ---------------------------------------------------------------------------

/**
 * Formatting options. The separator is externalised for NFR-11 rather than
 * hard-coded at call sites; this build is English and uses '.'.
 */
export interface FormatOptions {
  readonly decimalSeparator?: string;
}

/**
 * Render at the unit's precision — 1 dp for grams, 3 dp for kilograms (FR-13).
 *
 * Pads as well as rounds: `24` kg renders `24.000`, not `24`. Trailing zeros are
 * significant to the operator (I-3), and deriving them from the unit's precision
 * means I-3 holds regardless of how the value was constructed.
 *
 * THIS IS THE ONLY ROUNDING IN THE PRODUCT (I-4). A value rounded anywhere else
 * could cross a tolerance boundary and change a verdict — `94.549 g` rounding to
 * `94.5 g` is the difference between a reading judged on what was measured and one
 * judged on what was displayed. Tolerance evaluation (bolt 002) must run on the
 * unrounded value.
 */
export function format(q: Quantity, options: FormatOptions = {}): string {
  const text = q[AMOUNT].toFixed(decimalPlacesFor(q.unit));
  const separator = options.decimalSeparator ?? '.';
  return separator === '.' ? text : text.replace('.', separator);
}

/** `format` with the unit appended — "94.0 g", "24.000 kg". */
export function formatWithUnit(q: Quantity, options: FormatOptions = {}): string {
  return `${format(q, options)} ${q.unit}`;
}

/**
 * Serialise for storage or transport, at FULL precision.
 *
 * Distinct from `format`, which rounds for display. Persistence and the wire must
 * carry the exact value: SQLite `TEXT` not `REAL`, and a JSON string not a JSON
 * number — JSON numbers are IEEE-754 doubles, so a value that survived the database
 * would be destroyed in transit.
 */
export function toDecimalString(q: Quantity): string {
  // Serialise at no fewer decimal places than the unit's precision, and never fewer
  // than the value's own.
  //
  // `toFixed()` with no argument would drop trailing zeros — `24.000` kg becomes
  // `24` — because decimal.js does not retain them internally. Story
  // 001-exact-decimal-quantity requires the stored value to be byte-identical, so
  // the unit's precision sets a floor.
  //
  // The max() is what keeps both halves true: a computed value carrying more
  // precision than its unit displays (94.5494999 g) is serialised in full, while a
  // value carrying less (24 kg) is padded to the unit's 3 places.
  const places = Math.max(decimalPlacesFor(q.unit), q[AMOUNT].decimalPlaces());
  return q[AMOUNT].toFixed(places);
}

// NOTE: there is no toNumber, and there never should be. See ADR-1. Any future
// integration needing a raw number should convert at ITS OWN boundary from the
// output of `format`, and any proposal to add one here must supersede ADR-1
// explicitly rather than amend it quietly.
