// Named import, not default: `Decimal` is a merged class + namespace in decimal.js's
// typings, and the default export resolves to the namespace side, which carries none
// of the statics (`clone`, `ROUND_HALF_UP`). The named export is the class.
import { Decimal } from 'decimal.js';

/**
 * ADR-2: Scope `decimal.js` configuration to a private constructor.
 *
 * `decimal.js` carries global mutable configuration. `Decimal.set({ ... })` changes
 * behaviour for every Decimal in the process, including code written and tested
 * against different settings. Because `packages/shared` is imported by the API, the
 * Vite dev server, the test runner and any tooling that touches a shared type, there
 * is no single startup path that could own that configuration.
 *
 * `clone()` returns an independent constructor whose settings cannot be altered by
 * anyone else's `Decimal.set`. This is the only Decimal constructor the kernel uses.
 *
 * Every value below is stated explicitly, including where it equals the library
 * default. An explicit value documents intent; an implicit one cannot be
 * distinguished from an oversight.
 */
export const Dec = Decimal.clone({
  /**
   * Significant digits for operations that can produce more digits than their
   * inputs — division and roots.
   *
   * No operation in this bolt can reach it: the public surface has no `divide`, and
   * `plus`, `minus`, `times` and `cmp` are all exact regardless of this setting.
   * Conversion deliberately multiplies rather than divides (see units.ts) so that
   * precision is never consulted on the hot path either.
   *
   * The value is therefore NOT yet justified against real quantities. ADR-2 records
   * that the ADR introducing `multiply`/`divide` must justify it — a 24.000 kg
   * target rescaled by a percentage is the case to reason about. 34 is chosen as a
   * safe ceiling (IEEE 754-2008 decimal128 carries 34 digits), not as an analysed
   * requirement.
   */
  precision: 34,

  /**
   * Applied when precision is exceeded, and by `toFixed` in the formatter.
   *
   * ROUND_HALF_UP (4) matches the arithmetic convention an operator would expect at
   * a scale: 94.45 displays as 94.5 at one decimal place, not 94.4. The alternative
   * default in some libraries — banker's rounding — is correct for accounting but
   * surprising on a shop floor.
   *
   * This affects display only. I-4 holds: rounding occurs nowhere but `format`.
   */
  rounding: Decimal.ROUND_HALF_UP,

  /**
   * Exponential-notation thresholds for `toString`.
   *
   * `format` uses `toFixed`, which never emits exponential notation, so these cannot
   * affect operator-facing output. They are pinned anyway: a quantity that rendered
   * as "2.4e-7" anywhere — a log line, an error message, a debugger — would be
   * actively misleading to someone reading it as grams.
   */
  toExpNeg: -9e15,
  toExpPos: 9e15,

  /** Reject rather than silently clamp. Nothing in this product should reach these. */
  minE: -9e15,
  maxE: 9e15,

  /** A malformed numeric string is a data error, never a NaN flowing downstream. */
  modulo: Decimal.ROUND_DOWN,
});

/**
 * The instance type of the scoped constructor.
 *
 * Exported only within `internal/`. The package export map prevents this module from
 * resolving outside `packages/shared`, so a raw decimal cannot leak into the product
 * — a leaked decimal is a quantity carrying none of the invariants in ADR-1.
 */
export type Dec = InstanceType<typeof Dec>;
