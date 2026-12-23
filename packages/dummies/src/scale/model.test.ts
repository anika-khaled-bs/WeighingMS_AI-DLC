import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_HZ, SCALES, SimulatedScale, type ScaleSpec } from './model.js';

const spec3kg = SCALES.find((s) => s.scaleId === 'SCALE-3KG') as ScaleSpec;
const spec32kg = SCALES.find((s) => s.scaleId === 'SCALE-32KG') as ScaleSpec;

let scale: SimulatedScale;

beforeEach(() => {
  scale = new SimulatedScale(spec3kg);
});

/** Run the pour to completion, returning every reading. Deterministic — no timers. */
function pourToSettle(s: SimulatedScale, maxTicks = 2000): ReturnType<SimulatedScale['tick']>[] {
  const readings = [];
  for (let i = 0; i < maxTicks; i++) {
    const r = s.tick(1_000_000 + i * 50);
    readings.push(r);
    if (r.stable && i > 10) break;
  }
  return readings;
}

describe('sampling rate (IR-10)', () => {
  it('is configured at or above 10 Hz', () => {
    // NFR-01 allows 200 ms end-to-end. At 10 Hz the sampling interval alone is
    // 100 ms, leaving ~100 ms for transport and render.
    expect(SAMPLE_HZ).toBeGreaterThanOrEqual(10);
  });

  it('produces strictly monotonic timestamps even within one millisecond', () => {
    const a = scale.tick(5_000);
    const b = scale.tick(5_000);
    const c = scale.tick(5_000);
    expect(b.timestamp).toBeGreaterThan(a.timestamp);
    expect(c.timestamp).toBeGreaterThan(b.timestamp);
  });
});

describe('pour ramp', () => {
  it('lands inside tolerance in ok mode', () => {
    scale.startPour('94.0', '0.5', 'ok');
    const readings = pourToSettle(scale);
    const final = readings[readings.length - 1];
    // target + tol * 0.4 = 94.0 + 0.2 = 94.2
    expect(final?.netQty).toBe('94.2');
    expect(final?.stable).toBe(true);
  });

  it('lands well clear of the band in over mode', () => {
    scale.startPour('94.0', '0.5', 'over');
    const final = pourToSettle(scale).at(-1);
    // target + tol * 4.8 = 94.0 + 2.4 = 96.4 — the Workbook Step 24 overshoot case
    expect(final?.netQty).toBe('96.4');
  });

  it('lands below the band in under mode', () => {
    scale.startPour('94.0', '0.5', 'under');
    const final = pourToSettle(scale).at(-1);
    // target - tol * 3 = 94.0 - 1.5 = 92.5
    expect(final?.netQty).toBe('92.5');
  });

  it('decelerates as it approaches, rather than jumping', () => {
    scale.startPour('94.0', '0.5', 'ok');
    const readings = pourToSettle(scale);
    const values = readings.map((r) => Number(r.netQty));
    const earlyStep = (values[5] ?? 0) - (values[4] ?? 0);
    const lateStep = (values[values.length - 3] ?? 0) - (values[values.length - 4] ?? 0);
    expect(earlyStep).toBeGreaterThan(lateStep);
  });

  it('rises monotonically during an upward pour', () => {
    scale.startPour('1240.0', '6.0', 'ok');
    const values = pourToSettle(scale).map((r) => Number(r.netQty));
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThanOrEqual(values[i - 1] as number);
    }
  });

  it('reaches its landing point for every seed component', () => {
    const cases = [
      { spec: spec3kg, target: '1240.0', tol: '6.0', expected: '1242.4' },
      { spec: spec3kg, target: '386.0', tol: '2.0', expected: '386.8' },
      { spec: spec3kg, target: '94.0', tol: '0.5', expected: '94.2' },
      { spec: spec32kg, target: '24.000', tol: '0.120', expected: '24.048' },
      { spec: spec32kg, target: '9.600', tol: '0.048', expected: '9.619' },
    ];
    for (const { spec, target, tol, expected } of cases) {
      const s = new SimulatedScale(spec);
      s.startPour(target, tol, 'ok');
      expect(pourToSettle(s).at(-1)?.netQty).toBe(expected);
    }
  });
});

describe('stability', () => {
  it('reports unstable while the value is moving', () => {
    scale.startPour('1240.0', '6.0', 'ok');
    const early = scale.tick(1000);
    expect(early.stable).toBe(false);
  });

  it('reports stable once settled, so the station can decide what a reading means', () => {
    scale.startPour('94.0', '0.5', 'ok');
    expect(pourToSettle(scale).at(-1)?.stable).toBe(true);
  });
});

describe('tare (FR-11)', () => {
  it('zeroes the net reading against the current load', () => {
    scale.setGross('214');
    const { tareQty } = scale.tare();
    expect(tareQty).toBe('214.0');
    const reading = scale.tick();
    expect(reading.netQty).toBe('0.0');
    expect(reading.grossQty).toBe('214.0');
  });

  it('reports net, gross and tare separately', () => {
    scale.setGross('214');
    scale.tare();
    scale.startPour('94.0', '0.5', 'ok');
    const final = pourToSettle(scale).at(-1);
    expect(final?.netQty).toBe('94.2');
    expect(final?.grossQty).toBe('308.2');
    expect(final?.tareQty).toBe('214.0');
  });

  it('handles the 1.850 kg floor-scale container tare', () => {
    const s = new SimulatedScale(spec32kg);
    s.setGross('1.850');
    expect(s.tare().tareQty).toBe('1.850');
    s.startPour('24.000', '0.120', 'ok');
    const final = pourToSettle(s).at(-1);
    expect(final?.netQty).toBe('24.048');
    expect(final?.grossQty).toBe('25.898');
  });
});

describe('quantities on the wire', () => {
  it('emits decimal strings at the unit precision, never JSON numbers', () => {
    const s = new SimulatedScale(spec32kg);
    s.setGross('24.000');
    const reading = s.tick();
    expect(reading.netQty).toBe('24.000');
    expect(typeof reading.netQty).toBe('string');
    expect(JSON.stringify(reading)).toContain('"netQty":"24.000"');
  });

  it('keeps gram readings at one decimal place', () => {
    scale.setGross('1241.5');
    expect(scale.tick().netQty).toBe('1241.5');
  });

  it('represents a negative net without throwing', () => {
    scale.setGross('214');
    scale.tare();
    scale.setGross('100');
    expect(scale.tick().netQty).toBe('-114.0');
  });
});

describe('device faults', () => {
  it('reports disconnection', () => {
    scale.setConnected(false);
    expect(scale.tick().connected).toBe(false);
  });

  it('reports an out-of-calibration state distinctly from disconnection', () => {
    scale.setCalibration(false);
    const reading = scale.tick();
    // Three different operator actions; one generic error would send them to the
    // wrong one.
    expect(reading.inCalibration).toBe(false);
    expect(reading.connected).toBe(true);
  });

  it('reports over-range rather than an impossible number', () => {
    scale.setGross('3500');
    const reading = scale.tick();
    expect(reading.overRange).toBe(true);
    expect(reading.netQty).toBe('3500.0');
  });

  it('is not over-range exactly at capacity', () => {
    scale.setGross('3000');
    expect(scale.tick().overRange).toBe(false);
  });

  it('resets to an empty, connected, calibrated scale', () => {
    scale.setGross('500');
    scale.tare();
    scale.setConnected(false);
    scale.reset();
    const reading = scale.tick();
    expect(reading.netQty).toBe('0.0');
    expect(reading.tareQty).toBe('0.0');
    expect(reading.connected).toBe(true);
    expect(reading.inCalibration).toBe(true);
  });
});

describe('stopPour', () => {
  /**
   * Found during Workbook Step 30, where re-tare could not be demonstrated.
   *
   * The pour drives the **net** reading to its landing point (so that a 24 kg
   * component lands at 24 kg net rather than 24 kg gross behind a 1.85 kg tare).
   * The consequence is that taring while a pour is still active is undone on the
   * very next tick — net is forced straight back.
   *
   * That is correct for a pour in progress. It is wrong as a permanent state,
   * which is what it was: `stopPour` existed but nothing could reach it, so a
   * scenario could start a pour and never end it.
   */
  it('a tare during an active pour is driven straight back', () => {
    scale.setGross('214');
    scale.tare();
    scale.startPour('1240.0', '6.0', 'ok');
    pourToSettle(scale);

    scale.tare();

    // The ramp reacts within the same tick, so net never even reads zero — it is
    // already climbing back. Asserting a momentary 0.0 here would be asserting a
    // value the device does not pass through.
    const later = pourToSettle(scale).at(-1);
    expect(later?.netQty).toBe('1242.4');
  });

  it('holds the load in place, so a tare afterwards stays applied', () => {
    scale.setGross('214');
    scale.tare();
    scale.startPour('1240.0', '6.0', 'ok');
    const settled = pourToSettle(scale).at(-1);
    expect(settled?.netQty).toBe('1242.4');

    // The operator has stopped pouring. The material stays on the pan.
    scale.stopPour();
    scale.tare();

    const after = pourToSettle(scale).at(-1);
    // Net zeroed and STAYS zeroed...
    expect(after?.netQty).toBe('0.0');
    // ...while the dyestuff is demonstrably still there: the tare now carries
    // the container plus the 1242.4 g poured into it. Asserting the tare rather
    // than only the net is what distinguishes a tare from an emptied pan.
    expect(after?.tareQty).toBe('1456.4');
  });

  it('is a no-op when no pour is running', () => {
    scale.setGross('214');
    scale.stopPour();
    expect(scale.tick(1_000_000).grossQty).toBe('214.0');
  });
});

describe('scale registry', () => {
  it('reports capacity and resolution for both configured scales', () => {
    expect(SCALES).toHaveLength(2);
    expect(spec3kg).toMatchObject({
      label: '3 kg precision',
      capacityQty: '3000',
      resolutionQty: '0.1',
      unit: 'g',
    });
    expect(spec32kg).toMatchObject({
      label: '32 kg floor',
      capacityQty: '32.000',
      resolutionQty: '0.001',
      unit: 'kg',
    });
  });
});
