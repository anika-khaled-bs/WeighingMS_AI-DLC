/**
 * Invariants I-1 … I-7 from ddd-01-domain-model.md, plus the guarantees ADR-1 and
 * ADR-2 claim.
 *
 * Fixture values are the five seed components from the prototype
 * (customize-weighing-station.html lines 677-683). They are HARNESS data reused as a
 * scenario, never as agreed requirements — but they are the real numbers this kernel
 * will be asked to handle, which makes them the right fixtures.
 */
import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import {
  add,
  compare,
  convert,
  equals,
  format,
  formatWithUnit,
  greaterThanOrEqual,
  isNegative,
  isUnit,
  isZero,
  lessThanOrEqual,
  normalise,
  quantity,
  subtract,
  toDecimalString,
  tryParse,
  zero,
  type Quantity,
} from './quantity.js';

const SEED = {
  blue: quantity('1241.5', 'g'),
  red: quantity('385.4', 'g'),
  yellow: quantity('94.2', 'g'),
  sulphate: quantity('23.980', 'kg'),
  sodaAsh: quantity('9.621', 'kg'),
} as const;

const sumAll = (qs: readonly Quantity<'g'>[]): Quantity<'g'> =>
  qs.reduce((a, b) => add(a, b));

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

// ---------------------------------------------------------------------------

describe('I-1 — no quantity is represented as, or converted through, a float', () => {
  it.each([
    ['0.1', '0.2', '0.3'],
    ['0.1', '0.7', '0.8'],
    ['1.005', '0', '1.005'],
    ['2.675', '0', '2.675'],
    ['0.000001', '0.000002', '0.000003'],
    ['1241.5', '385.4', '1626.9'],
  ])('%s + %s is exactly %s', (a, b, expected) => {
    expect(toDecimalString(add(quantity(a, 'g'), quantity(b, 'g')))).toBe(expected);
  });

  it('demonstrates the float behaviour it exists to prevent', () => {
    // The control case. If this ever stops being true, JavaScript changed, not us.
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(toDecimalString(add(quantity('0.1', 'g'), quantity('0.2', 'g')))).toBe('0.3');
  });

  it('rejects construction from a value that has already been through IEEE-754', () => {
    // @ts-expect-error — a number cannot satisfy the string parameter. This is the
    // compile-time half of I-1: by the time 0.1+0.2 is a number it is already wrong.
    expect(() => quantity(0.30000000000000004, 'g')).toThrow();
  });
});

describe('I-2 — addition is exact and order-independent', () => {
  it('totals the five seed components to 35.3221 kg', () => {
    const inGrams = [
      SEED.blue,
      SEED.red,
      SEED.yellow,
      convert(SEED.sulphate, 'g'),
      convert(SEED.sodaAsh, 'g'),
    ];
    expect(toDecimalString(convert(sumAll(inGrams), 'kg'))).toBe('35.3221');
  });

  it('gives the same total under all 120 orderings', () => {
    const inGrams = [
      SEED.blue,
      SEED.red,
      SEED.yellow,
      convert(SEED.sulphate, 'g'),
      convert(SEED.sodaAsh, 'g'),
    ];
    const orderings = permutations(inGrams);
    expect(orderings).toHaveLength(120);

    const totals = new Set(orderings.map((o) => toDecimalString(sumAll(o))));
    expect(totals.size).toBe(1);
    expect([...totals][0]).toBe('35322.1');
  });
});

describe('I-3 — trailing zeros survive, because precision comes from the unit', () => {
  it.each([
    ['24', 'kg', '24.000'],
    ['24.000', 'kg', '24.000'],
    ['24.0', 'kg', '24.000'],
    ['9.6', 'kg', '9.600'],
    ['1240', 'g', '1240.0'],
    ['94', 'g', '94.0'],
  ] as const)('%s %s formats as %s', (amount, unit, expected) => {
    expect(format(quantity(amount, unit))).toBe(expected);
  });

  it('treats 24 kg and 24.000 kg as the same value', () => {
    expect(equals(quantity('24', 'kg'), quantity('24.000', 'kg'))).toBe(true);
  });

  it('formats every seed component at its own precision', () => {
    expect(formatWithUnit(SEED.blue)).toBe('1241.5 g');
    expect(formatWithUnit(SEED.yellow)).toBe('94.2 g');
    expect(formatWithUnit(SEED.sulphate)).toBe('23.980 kg');
    expect(formatWithUnit(SEED.sodaAsh)).toBe('9.621 kg');
  });
});

describe('I-4 — rounding occurs only in format', () => {
  it('does not round in arithmetic', () => {
    const precise = quantity('94.5494999', 'g');
    expect(toDecimalString(add(precise, zero('g')))).toBe('94.5494999');
    expect(toDecimalString(subtract(precise, zero('g')))).toBe('94.5494999');
  });

  it('does not round in conversion', () => {
    expect(toDecimalString(convert(quantity('1241.5678', 'g'), 'kg'))).toBe('1.2415678');
  });

  it('serialises at no fewer places than the unit, and never fewer than the value', () => {
    // The bug this test caught: toFixed() with no argument drops trailing zeros,
    // so 24.000 kg was being stored as "24".
    expect(toDecimalString(quantity('24.000', 'kg'))).toBe('24.000');
    expect(toDecimalString(quantity('94.5494999', 'g'))).toBe('94.5494999');
  });

  it('does not round in serialisation for storage or transport', () => {
    expect(toDecimalString(quantity('94.5494999', 'g'))).toBe('94.5494999');
  });

  it('rounds only when formatting for display', () => {
    expect(format(quantity('94.5494999', 'g'))).toBe('94.5');
  });

  it('keeps the unrounded value available after formatting — display must not decide a verdict', () => {
    // 94.549 g displays as 94.5, which sits inside a 94.0 ± 0.5 band. The unrounded
    // value sits outside it. Tolerance evaluation (bolt 002) must use the unrounded
    // value, so it must still be retrievable here.
    const reading = quantity('94.549', 'g');
    expect(format(reading)).toBe('94.5');
    const toleranceMax = quantity('94.5', 'g');
    expect(lessThanOrEqual(reading, toleranceMax)).toBe(false);
  });
});

describe('I-5 — conversion round-trips exactly in both directions', () => {
  it.each(['1241.5', '385.4', '94.2', '0.001'])('g -> kg -> g for %s', (amount) => {
    const original = quantity(amount, 'g');
    expect(toDecimalString(convert(convert(original, 'kg'), 'g'))).toBe(amount);
  });

  it.each(['23.980', '9.621', '0.000001'])('kg -> g -> kg for %s', (amount) => {
    const original = quantity(amount, 'kg');
    expect(equals(convert(convert(original, 'g'), 'kg'), original)).toBe(true);
  });

  it('converts between the units with the documented factor', () => {
    // Serialised at the TARGET unit's floor: 1 dp for grams, 3 for kilograms.
    expect(toDecimalString(convert(quantity('1', 'kg'), 'g'))).toBe('1000.0');
    expect(toDecimalString(convert(quantity('1000', 'g'), 'kg'))).toBe('1.000');
    expect(format(convert(quantity('1', 'kg'), 'g'))).toBe('1000.0');
  });

  it('is a no-op when the unit already matches', () => {
    expect(equals(convert(SEED.blue, 'g'), SEED.blue)).toBe(true);
  });

  it('normalises a pair into a common unit for comparison', () => {
    const [a, b] = normalise(quantity('1000', 'g'), quantity('1', 'kg'));
    expect(equals(a, b)).toBe(true);
    expect(a.unit).toBe('kg');
  });
});

describe('I-6 — mismatched units are rejected at compile time', () => {
  // These assertions are the point of I-6 and they are checked by `tsc`, not at
  // runtime. A runtime test would prove the wrong thing: it would exercise a
  // fallback that should be unreachable, and would still pass if the compile-time
  // guarantee were lost.
  it('will not compile an operation across units', () => {
    const grams = quantity('94.0', 'g');
    const kilos = quantity('24.000', 'kg');

    // @ts-expect-error — cannot add grams to kilograms
    expect(() => add(grams, kilos)).toBeDefined();
    // @ts-expect-error — cannot subtract across units
    expect(() => subtract(grams, kilos)).toBeDefined();
    // @ts-expect-error — cannot compare across units
    expect(() => compare(grams, kilos)).toBeDefined();

    // The explicit conversion is the only route, and it compiles.
    expect(compare(grams, convert(kilos, 'g'))).toBe(-1);
  });

  it('will not accept an unknown unit', () => {
    // @ts-expect-error — 'lb' is not a Unit; the enumeration is closed
    expect(() => quantity('1', 'lb')).toBeDefined();
  });
});

describe('I-7 — every operation is total', () => {
  it('represents a negative result rather than throwing or clamping', () => {
    // Yellow RGB overshoot: 96.4 g against a 94.0 g target.
    const difference = subtract(quantity('94.0', 'g'), quantity('96.4', 'g'));
    expect(toDecimalString(difference)).toBe('-2.4');
    expect(isNegative(difference)).toBe(true);
  });

  it('handles zero', () => {
    expect(isZero(zero('g'))).toBe(true);
    expect(isNegative(zero('g'))).toBe(false);
    expect(format(zero('kg'))).toBe('0.000');
  });

  it('treats negative zero as zero, not as negative', () => {
    const negZero = subtract(zero('g'), zero('g'));
    expect(isZero(negZero)).toBe(true);
    expect(isNegative(negZero)).toBe(false);
  });

  it('handles values far larger than any real scale', () => {
    const huge = quantity('999999999999.999', 'kg');
    expect(format(huge)).toBe('999999999999.999');
    expect(isNegative(huge)).toBe(false);
  });

  it('orders values correctly across the comparison surface', () => {
    const a = quantity('93.4', 'g');
    const b = quantity('94.5', 'g');
    expect(compare(a, b)).toBe(-1);
    expect(compare(b, a)).toBe(1);
    expect(compare(a, a)).toBe(0);
    expect(lessThanOrEqual(a, b)).toBe(true);
    expect(greaterThanOrEqual(b, a)).toBe(true);
    expect(greaterThanOrEqual(a, a)).toBe(true);
  });
});

describe('parsing — the boundary where NFR-16 is most often lost', () => {
  it.each([
    ['', 'empty'],
    ['   ', 'whitespace'],
    ['1e3', 'exponential notation'],
    ['1E3', 'exponential notation, upper case'],
    ['NaN', 'NaN'],
    ['Infinity', 'Infinity'],
    ['-Infinity', 'negative Infinity'],
    ['0x10', 'hexadecimal'],
    ['1,5', 'comma separator'],
    ['1.2.3', 'two separators'],
    ['94.0 g', 'unit suffix'],
    ['.5', 'leading separator'],
    ['5.', 'trailing separator'],
    ['+5', 'explicit plus'],
    ['１２３', 'full-width digits'],
  ])('rejects %o (%s)', (input) => {
    expect(tryParse(input, 'g').ok).toBe(false);
  });

  it('rejects a pathologically long input', () => {
    expect(tryParse('1'.repeat(100), 'g').ok).toBe(false);
  });

  it.each(['94.0', '1241.5', '-2.4', '0.000001'])('accepts %s', (input) => {
    const result = tryParse(input, 'g');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(toDecimalString(result.value)).toBe(input);
    }
  });

  it('accepts values whose precision is below the unit floor', () => {
    // '0' and '24' are valid input; serialisation pads them to the unit's places.
    expect(toDecimalString(quantity('0', 'g'))).toBe('0.0');
    expect(toDecimalString(quantity('24', 'kg'))).toBe('24.000');
  });

  it('throws from quantity() where tryParse returns a result', () => {
    expect(() => quantity('1e3', 'g')).toThrow(RangeError);
    const result = tryParse('1e3', 'g');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('exponential');
    }
  });

  it('names the offending input in the error message', () => {
    expect(() => quantity('NaN', 'kg')).toThrow(/NaN/);
  });

  it('validates units at runtime for data arriving from outside', () => {
    expect(isUnit('g')).toBe(true);
    expect(isUnit('kg')).toBe(true);
    expect(isUnit('lb')).toBe(false);
    expect(isUnit('')).toBe(false);
  });
});

describe('ADR-1 — the wrapper is opaque and has no escape hatch', () => {
  it('exposes no toNumber', () => {
    const q = quantity('94.0', 'g') as unknown as Record<string, unknown>;
    expect(q['toNumber']).toBeUndefined();
    expect(q['toFixed']).toBeUndefined();
    expect(q['round']).toBeUndefined();
    expect(q['plus']).toBeUndefined();
  });

  it('keeps the underlying decimal unreachable by property enumeration', () => {
    const q = quantity('94.0', 'g');
    expect(Object.keys(q)).toEqual(['unit']);
    expect(JSON.stringify(q)).toBe('{"unit":"g"}');
  });

  it('is frozen', () => {
    const q = quantity('94.0', 'g');
    expect(Object.isFrozen(q)).toBe(true);
  });

  it('does not treat two wrappers of equal value as identical objects', () => {
    const a = quantity('94.0', 'g');
    const b = quantity('94.0', 'g');
    // This is why `coding-standards.md` forbids === on quantities.
    expect(a === b).toBe(false);
    expect(equals(a, b)).toBe(true);
  });
});

describe('ADR-2 — kernel arithmetic is isolated from global decimal.js configuration', () => {
  it('is unaffected by a hostile global reconfiguration', () => {
    // Without the scoped clone this test fails, and ordinary float-trap tests would
    // NOT catch the problem — they pass under any sane precision. This is the only
    // assertion that demonstrates the isolation is real.
    const before = toDecimalString(add(SEED.blue, SEED.red));
    const formattedBefore = format(quantity('1241.55', 'g'));

    Decimal.set({ precision: 3, rounding: Decimal.ROUND_DOWN, toExpPos: 1 });
    try {
      expect(toDecimalString(add(SEED.blue, SEED.red))).toBe(before);
      expect(format(quantity('1241.55', 'g'))).toBe(formattedBefore);
  expect(toDecimalString(convert(SEED.sulphate, 'g'))).toBe('23980.0');
    } finally {
      Decimal.set({ defaults: true });
    }
  });

  it('rounds half-up at the display boundary, as configured', () => {
    expect(format(quantity('94.45', 'g'))).toBe('94.5');
    expect(format(quantity('94.44', 'g'))).toBe('94.4');
    expect(format(quantity('24.0005', 'kg'))).toBe('24.001');
  });

  it('never emits exponential notation', () => {
    expect(format(quantity('0.0000001', 'kg'))).toBe('0.000');
    expect(toDecimalString(quantity('0.0000001', 'kg'))).toBe('0.0000001');
    expect(format(quantity('100000000000', 'g'))).toBe('100000000000.0');
  });
});
