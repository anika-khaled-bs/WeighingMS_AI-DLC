/**
 * The Workbook Step 22 boundary set is the contract for this module.
 *
 *   93.4 → near   93.5 → ok   94.0 → ok   94.5 → ok   94.6 → over
 *
 * against Remazol Yellow RGB, target 94.0 g, tolerance ±0.5 g.
 */
import { describe, expect, it } from 'vitest';
import { convert, quantity } from './quantity.js';
import {
  band,
  bandMax,
  bandMin,
  evaluateZone,
  isWithinTolerance,
  nearThreshold,
  zoneSeverity,
} from './tolerance.js';

const yellow = band(quantity('94.0', 'g'), quantity('0.5', 'g'));

describe('Workbook Step 22 — the boundary contract', () => {
  it.each([
    ['93.4', 'near'],
    ['93.5', 'ok'],
    ['94.0', 'ok'],
    ['94.5', 'ok'],
    ['94.6', 'over'],
  ] as const)('%s g against 94.0 ± 0.5 is %s', (reading, expected) => {
    expect(evaluateZone(quantity(reading, 'g'), yellow)).toBe(expected);
  });
});

describe('T-1 — both bounds are inclusive', () => {
  it('treats target + tolerance exactly as ok, not over', () => {
    // The off-by-one a naive `>=` ordering would introduce. 94.5 is acceptable.
    expect(evaluateZone(quantity('94.5', 'g'), yellow)).toBe('ok');
  });

  it('treats target − tolerance exactly as ok, not near', () => {
    expect(evaluateZone(quantity('93.5', 'g'), yellow)).toBe('ok');
  });

  it('is over one increment above the upper bound', () => {
    expect(evaluateZone(quantity('94.6', 'g'), yellow)).toBe('over');
  });

  it('is near one increment below the lower bound', () => {
    expect(evaluateZone(quantity('93.4', 'g'), yellow)).toBe('near');
  });

  it('exposes the bounds it used', () => {
    expect(bandMin(yellow).unit).toBe('g');
    expect(evaluateZone(bandMin(yellow), yellow)).toBe('ok');
    expect(evaluateZone(bandMax(yellow), yellow)).toBe('ok');
  });
});

describe('the five-point sweep across every seed component', () => {
  // Explicit values rather than computed offsets: a test about decimal exactness
  // has no business doing float arithmetic to build its own fixtures.
  it.each([
    ['Blue RSPL', 'g', '1240.0', '6.0', '1233.9', '1234.0', '1240.0', '1246.0', '1246.1'],
    ['Red RB', 'g', '386.0', '2.0', '383.9', '384.0', '386.0', '388.0', '388.1'],
    ['Yellow RGB', 'g', '94.0', '0.5', '93.4', '93.5', '94.0', '94.5', '94.6'],
    ['Sodium Sulphate', 'kg', '24.000', '0.120', '23.879', '23.880', '24.000', '24.120', '24.121'],
    ['Soda Ash', 'kg', '9.600', '0.048', '9.551', '9.552', '9.600', '9.648', '9.649'],
  ] as const)(
    '%s sweeps near / ok / ok / ok / over',
    (_name, unit, target, tolerance, belowMin, atMin, atTarget, atMax, aboveMax) => {
      const b = band(quantity(target, unit), quantity(tolerance, unit));
      expect([
        evaluateZone(quantity(belowMin, unit), b),
        evaluateZone(quantity(atMin, unit), b),
        evaluateZone(quantity(atTarget, unit), b),
        evaluateZone(quantity(atMax, unit), b),
        evaluateZone(quantity(aboveMax, unit), b),
      ]).toEqual(['near', 'ok', 'ok', 'ok', 'over']);
    },
  );
});

describe('T-3 — evaluation runs on the unrounded value', () => {
  it('rejects a reading that would appear acceptable once displayed', () => {
    // 94.549 g displays as 94.5, which is inside the band. The unrounded value is
    // outside it. If display fed the zone check, this would wrongly read ok.
    const reading = quantity('94.549', 'g');
    expect(evaluateZone(reading, yellow)).toBe('over');
  });

  it('accepts a reading just inside the bound at full precision', () => {
    expect(evaluateZone(quantity('94.4999', 'g'), yellow)).toBe('ok');
  });
});

describe('T-4 — near never permits confirmation', () => {
  it.each(['93.4', '90.0', '84.6'])('%s g is not confirmable', (reading) => {
    const zone = evaluateZone(quantity(reading, 'g'), yellow);
    expect(['near', 'under']).toContain(zone);
    expect(isWithinTolerance(quantity(reading, 'g'), yellow)).toBe(false);
  });

  it('only ok is confirmable', () => {
    expect(isWithinTolerance(quantity('94.0', 'g'), yellow)).toBe(true);
    expect(isWithinTolerance(quantity('94.6', 'g'), yellow)).toBe(false);
  });
});

describe('the near / under boundary', () => {
  it('is target × 0.9, exactly', () => {
    expect(evaluateZone(nearThreshold(yellow), yellow)).toBe('near');
  });

  it('is near at exactly 84.6 g and under just below', () => {
    // 94.0 × 0.9 = 84.6
    expect(evaluateZone(quantity('84.6', 'g'), yellow)).toBe('near');
    expect(evaluateZone(quantity('84.5', 'g'), yellow)).toBe('under');
  });

  it('computes the threshold exactly for a kilogram component', () => {
    const sulphate = band(quantity('24.000', 'kg'), quantity('0.120', 'kg'));
    // 24.000 × 0.9 = 21.600
    expect(evaluateZone(quantity('21.600', 'kg'), sulphate)).toBe('near');
    expect(evaluateZone(quantity('21.599', 'kg'), sulphate)).toBe('under');
  });
});

describe('T-5 — totality', () => {
  it('handles a zero tolerance by degenerating cleanly', () => {
    const exact = band(quantity('94.0', 'g'), quantity('0', 'g'));
    expect(evaluateZone(quantity('94.0', 'g'), exact)).toBe('ok');
    expect(evaluateZone(quantity('94.1', 'g'), exact)).toBe('over');
    expect(evaluateZone(quantity('93.9', 'g'), exact)).toBe('near');
  });

  it('handles a zero reading', () => {
    expect(evaluateZone(quantity('0', 'g'), yellow)).toBe('under');
  });

  it('handles a negative reading without throwing', () => {
    expect(evaluateZone(quantity('-5.0', 'g'), yellow)).toBe('under');
  });

  it('handles a reading far above target', () => {
    expect(evaluateZone(quantity('999.9', 'g'), yellow)).toBe('over');
  });

  it('handles a tolerance wide enough to make near unreachable', () => {
    // tolerance > 10% of target, so the ok band swallows the near region entirely.
    const wide = band(quantity('100.0', 'g'), quantity('50.0', 'g'));
    expect(evaluateZone(quantity('60.0', 'g'), wide)).toBe('ok');
    expect(evaluateZone(quantity('49.9', 'g'), wide)).toBe('under');
  });
});

describe('unit safety carries over from the kernel', () => {
  it('will not evaluate grams against a kilogram band', () => {
    const sulphate = band(quantity('24.000', 'kg'), quantity('0.120', 'kg'));
    // @ts-expect-error — cannot evaluate a gram reading against a kilogram band
    expect(() => evaluateZone(quantity('94.0', 'g'), sulphate)).toBeDefined();

    // Explicit conversion is the only route, and it compiles.
    expect(evaluateZone(convert(quantity('24000.0', 'g'), 'kg'), sulphate)).toBe('ok');
  });
});

describe('zone severity is display ordering only', () => {
  it('orders ok first and over last', () => {
    expect(zoneSeverity('ok')).toBeLessThan(zoneSeverity('near'));
    expect(zoneSeverity('under')).toBeLessThan(zoneSeverity('over'));
  });
});
