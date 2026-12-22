import { describe, expect, it } from 'vitest';
import { format, quantity, toDecimalString } from './quantity.js';
import { band } from './tolerance.js';
import {
  isOverTolerance,
  remaining,
  selectScale,
  surplus,
  type ScaleCapability,
} from './weighing-math.js';

/** The two configured scales, in grams, as unit 004's registry will supply them. */
const GRAM_REGISTRY: readonly ScaleCapability<'g'>[] = [
  {
    scaleId: 'SCALE-3KG',
    label: '3 kg precision',
    capacity: quantity('3000', 'g'),
    resolution: quantity('0.1', 'g'),
  },
  {
    scaleId: 'SCALE-32KG',
    label: '32 kg floor',
    capacity: quantity('32000', 'g'),
    resolution: quantity('1.0', 'g'),
  },
];

describe('selectScale — FR-12, D-04 smallest scale that fits', () => {
  it('puts a 94 g dyestuff on the precision scale', () => {
    const result = selectScale(quantity('94.0', 'g'), quantity('214', 'g'), GRAM_REGISTRY);
    expect(result).toMatchObject({ ok: true, scale: { scaleId: 'SCALE-3KG' } });
  });

  it('puts a 24 kg salt on the floor scale', () => {
    const result = selectScale(
      quantity('24000.0', 'g'),
      quantity('1850', 'g'),
      GRAM_REGISTRY,
    );
    expect(result).toMatchObject({ ok: true, scale: { scaleId: 'SCALE-32KG' } });
  });

  it.each([
    ['1240.0', '214', 'SCALE-3KG'],
    ['386.0', '214', 'SCALE-3KG'],
    ['94.0', '214', 'SCALE-3KG'],
    ['24000.0', '1850', 'SCALE-32KG'],
    ['9600.0', '1850', 'SCALE-32KG'],
  ])('routes target %s g with tare %s g to %s', (target, tare, expected) => {
    const result = selectScale(quantity(target, 'g'), quantity(tare, 'g'), GRAM_REGISTRY);
    expect(result.ok && result.scale.scaleId).toBe(expected);
  });

  it('tests GROSS load, not target alone', () => {
    // 2900 g target fits the 3 kg scale; with a 214 g tare the gross is 3114 g and
    // it does not. Tare is material, not bookkeeping.
    const withoutTare = selectScale(
      quantity('2900.0', 'g'),
      quantity('0', 'g'),
      GRAM_REGISTRY,
    );
    const withTare = selectScale(
      quantity('2900.0', 'g'),
      quantity('214', 'g'),
      GRAM_REGISTRY,
    );
    expect(withoutTare.ok && withoutTare.scale.scaleId).toBe('SCALE-3KG');
    expect(withTare.ok && withTare.scale.scaleId).toBe('SCALE-32KG');
  });

  it('fits exactly at capacity — the bound is inclusive', () => {
    const result = selectScale(quantity('3000', 'g'), quantity('0', 'g'), GRAM_REGISTRY);
    expect(result.ok && result.scale.scaleId).toBe('SCALE-3KG');
  });

  it('returns an explicit failure when nothing fits, never a nearest guess', () => {
    const result = selectScale(
      quantity('50000.0', 'g'),
      quantity('0', 'g'),
      GRAM_REGISTRY,
    );
    expect(result).toEqual({ ok: false, reason: 'NO_SUITABLE_SCALE' });
  });

  it('returns an explicit failure for an empty registry, never a null dereference', () => {
    expect(selectScale(quantity('94.0', 'g'), quantity('0', 'g'), [])).toEqual({
      ok: false,
      reason: 'EMPTY_REGISTRY',
    });
  });

  it('breaks a capacity tie deterministically', () => {
    // A flickering scale badge between identical loads would be a real defect.
    const tied: readonly ScaleCapability<'g'>[] = [
      { scaleId: 'SCALE-B', label: 'B', capacity: quantity('3000', 'g'), resolution: quantity('0.1', 'g') },
      { scaleId: 'SCALE-A', label: 'A', capacity: quantity('3000', 'g'), resolution: quantity('0.1', 'g') },
    ];
    const first = selectScale(quantity('94.0', 'g'), quantity('0', 'g'), tied);
    const second = selectScale(quantity('94.0', 'g'), quantity('0', 'g'), [...tied].reverse());
    expect(first.ok && first.scale.scaleId).toBe('SCALE-A');
    expect(second.ok && second.scale.scaleId).toBe('SCALE-A');
  });

  it('still selects an uncalibrated scale — blocking is FR-14, a separate concern', () => {
    // The rule knows nothing about calibration. Unit 004 blocks weighing; conflating
    // the two here would silently fall back to a less suitable instrument.
    const result = selectScale(quantity('94.0', 'g'), quantity('0', 'g'), GRAM_REGISTRY);
    expect(result.ok).toBe(true);
  });
});

describe('remaining — FR-17, clamped at zero', () => {
  it('reports the difference while below target', () => {
    expect(toDecimalString(remaining(quantity('94.0', 'g'), quantity('80.0', 'g')))).toBe(
      '14.0',
    );
  });

  it('reports zero exactly at target', () => {
    expect(toDecimalString(remaining(quantity('94.0', 'g'), quantity('94.0', 'g')))).toBe(
      '0.0',
    );
  });

  it('CLAMPS at zero once past target, never going negative', () => {
    // A readout showing "still to weigh: -2.4 g" is worse than useless at a scale.
    expect(toDecimalString(remaining(quantity('94.0', 'g'), quantity('96.4', 'g')))).toBe(
      '0.0',
    );
  });

  it('equals the full target at zero', () => {
    expect(format(remaining(quantity('24.000', 'kg'), quantity('0', 'kg')))).toBe(
      '24.000',
    );
  });

  it('exceeds target for a negative reading', () => {
    expect(toDecimalString(remaining(quantity('94.0', 'g'), quantity('-5.0', 'g')))).toBe(
      '99.0',
    );
  });
});

describe('isOverTolerance — independent of the surplus convention', () => {
  const yellow = band(quantity('94.0', 'g'), quantity('0.5', 'g'));

  it('is false at the upper bound exactly', () => {
    expect(isOverTolerance(quantity('94.5', 'g'), yellow)).toBe(false);
  });

  it('is true one increment above', () => {
    expect(isOverTolerance(quantity('94.6', 'g'), yellow)).toBe(true);
  });

  it('is false below the band', () => {
    expect(isOverTolerance(quantity('90.0', 'g'), yellow)).toBe(false);
  });
});

describe('surplus — D-13, decided at Step 24', () => {
  const yellow = band(quantity('94.0', 'g'), quantity('0.5', 'g'));
  const overshoot = quantity('96.4', 'g');

  it('gives 1.9 g under the brief reading (above tolerance max)', () => {
    expect(toDecimalString(surplus(overshoot, yellow, 'above-tolerance-max'))).toBe('1.9');
  });

  it('gives 2.4 g under the prototype reading (above target)', () => {
    expect(toDecimalString(surplus(overshoot, yellow, 'above-target'))).toBe('2.4');
  });

  it('uses the brief reading by default (D-13)', () => {
    // Decided, not defaulted. The alternative stays implemented and tested so the
    // decision is reversible by changing one constant.
    expect(toDecimalString(surplus(overshoot, yellow))).toBe('1.9');
  });

  it('is zero when not past the threshold, under either convention', () => {
    const inside = quantity('94.2', 'g');
    expect(toDecimalString(surplus(inside, yellow, 'above-tolerance-max'))).toBe('0.0');
    // Note the conventions DISAGREE here: 94.2 is above target but inside the band.
    expect(toDecimalString(surplus(inside, yellow, 'above-target'))).toBe('0.2');
  });

  it('is the case that decided D-13', () => {
    // A reading comfortably INSIDE tolerance but above target. The prototype's
    // reading would report a 0.4 g surplus on a perfectly acceptable weighing —
    // noise on the operator's screen — and its surplus panel is static markup that
    // never recalculates, so there is no evidence that was intended.
    const insideButAboveTarget = quantity('94.4', 'g');
    expect(toDecimalString(surplus(insideButAboveTarget, yellow, 'above-tolerance-max'))).toBe('0.0');
    expect(toDecimalString(surplus(insideButAboveTarget, yellow, 'above-target'))).toBe('0.4');
  });

  it('agrees at exactly target under both conventions', () => {
    expect(toDecimalString(surplus(quantity('94.0', 'g'), yellow, 'above-target'))).toBe('0.0');
    expect(toDecimalString(surplus(quantity('94.0', 'g'), yellow, 'above-tolerance-max'))).toBe('0.0');
  });

  it('handles a kilogram component', () => {
    const sulphate = band(quantity('24.000', 'kg'), quantity('0.120', 'kg'));
    expect(toDecimalString(surplus(quantity('24.500', 'kg'), sulphate, 'above-tolerance-max'))).toBe('0.380');
  });
});

describe('unit safety', () => {
  it('will not mix units across scale selection', () => {
    // @ts-expect-error — a kilogram tare against a gram target
    expect(() => selectScale(quantity('94.0', 'g'), quantity('1.850', 'kg'), GRAM_REGISTRY)).toBeDefined();
  });

  it('will not mix units in remaining', () => {
    // @ts-expect-error — kilogram reading against a gram target
    expect(() => remaining(quantity('94.0', 'g'), quantity('0.094', 'kg'))).toBeDefined();
  });

  it('will not evaluate surplus against a band in another unit', () => {
    const sulphate = band(quantity('24.000', 'kg'), quantity('0.120', 'kg'));
    // @ts-expect-error — gram reading against a kilogram band
    expect(() => surplus(quantity('94.0', 'g'), sulphate)).toBeDefined();
  });
});
