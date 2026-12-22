/**
 * The simulated balance.
 *
 * Pure state machine: it advances by elapsed time and holds no timers of its own, so
 * tests can drive it deterministically instead of sleeping. Transport (SSE) and
 * wall-clock ticking live in the routes.
 *
 * All weights are decimal STRINGS. A JSON number is an IEEE-754 double (NFR-16).
 *
 * The ramp shape is taken from the prototype's simulation (line 796):
 *     step = max(target * 0.004, remaining * 0.055)   on a ~34 ms tick
 * That code is HARNESS, not product behaviour — but as a model of a *dummy device* it
 * is exactly right, since decelerating as the target approaches is what a real pour
 * looks like.
 */

export type ScaleId = 'SCALE-3KG' | 'SCALE-32KG';

export interface ScaleSpec {
  readonly scaleId: ScaleId;
  readonly label: string;
  /** Physical instrument capacity. NOT the progress bar's axis maximum. */
  readonly capacityQty: string;
  readonly resolutionQty: string;
  readonly unit: 'g' | 'kg';
}

export const SCALES: readonly ScaleSpec[] = [
  {
    scaleId: 'SCALE-3KG',
    label: '3 kg precision',
    capacityQty: '3000',
    resolutionQty: '0.1',
    unit: 'g',
  },
  {
    scaleId: 'SCALE-32KG',
    label: '32 kg floor',
    capacityQty: '32.000',
    resolutionQty: '0.001',
    unit: 'kg',
  },
];

export type PourMode = 'ok' | 'over' | 'under';

/** Reported state of one scale. */
export interface ScaleReading {
  readonly scaleId: ScaleId;
  /** Net of tare — what the operator weighs against. */
  readonly netQty: string;
  readonly grossQty: string;
  readonly tareQty: string;
  readonly unit: 'g' | 'kg';
  /** False while the value is still moving. The station must not confirm on it. */
  readonly stable: boolean;
  /** Milliseconds since epoch; strictly monotonic within a session. */
  readonly timestamp: number;
  readonly inCalibration: boolean;
  readonly connected: boolean;
  readonly overRange: boolean;
}

interface PourState {
  readonly targetMinor: bigint;
  /**
   * Landing point expressed as NET, not gross.
   *
   * A recipe target is a net figure — it is the material, not the material plus the
   * container. The ramp therefore drives gross toward `tare + landingNet`. Targeting
   * gross would land a 24.000 kg component at 22.198 kg net behind a 1.850 kg tare.
   */
  readonly landingNetMinor: bigint;
  readonly mode: PourMode;
}

/**
 * Internal arithmetic runs in integer MINOR UNITS (tenths of a gram, thousandths of
 * a kilogram) rather than floats.
 *
 * This matters even in a dummy: accumulating a pour in floating point would make the
 * dummy itself the source of the drift that NFR-16 exists to prevent, and the station
 * would be blamed for it. Integers at the device, decimal strings on the wire.
 */
const MINOR_PLACES: Readonly<Record<'g' | 'kg', number>> = { g: 1, kg: 3 };

/**
 * Minor units are `bigint`, never `number`.
 *
 * The obvious shortcut — convert to `number` once and do integer maths there — is
 * what the NFR-16 lint rule flags, and it is right to. A JS number is exact only
 * below 2^53, and more importantly the conversion is the habit this product cannot
 * afford anywhere near a weight. `bigint` is exactly integral with no ceiling, so
 * there is no reason to reach for the shortcut.
 *
 * This unit deliberately does not depend on `001-weighing-kernel` (D-08), so it
 * cannot borrow the kernel's Quantity type — a dummy sharing the kernel's arithmetic
 * could mask a kernel bug. It therefore does its own exact integer maths.
 */
function toMinor(value: string, unit: 'g' | 'kg'): bigint {
  const places = MINOR_PLACES[unit];
  const negative = value.startsWith('-');
  const [whole = '0', fraction = ''] = value.replace('-', '').split('.');
  const padded = (fraction + '0'.repeat(places)).slice(0, places);
  const magnitude = BigInt(whole) * 10n ** BigInt(places) + BigInt(padded || '0');
  return negative ? -magnitude : magnitude;
}

function toDecimalString(minor: bigint, unit: 'g' | 'kg'): string {
  const places = MINOR_PLACES[unit];
  const negative = minor < 0n;
  const digits = (negative ? -minor : minor).toString().padStart(places + 1, '0');
  const whole = digits.slice(0, digits.length - places);
  const fraction = places === 0 ? '' : `.${digits.slice(digits.length - places)}`;
  return `${negative ? '-' : ''}${whole}${fraction}`;
}

const absBig = (v: bigint): bigint => (v < 0n ? -v : v);
const signBig = (v: bigint): bigint => (v === 0n ? 0n : v < 0n ? -1n : 1n);
const maxBig = (...vs: bigint[]): bigint => vs.reduce((a, b) => (a > b ? a : b));
const minBig = (a: bigint, b: bigint): bigint => (a < b ? a : b);

/** Samples per second. IR-10 requires at least 10. */
export const SAMPLE_HZ = 20;
const TICK_MS = 1000 / SAMPLE_HZ;

/** Consecutive unchanged samples before the reading is declared stable. */
const STABLE_TICKS = 6;

export class SimulatedScale {
  readonly spec: ScaleSpec;

  #grossMinor = 0n;
  #tareMinor = 0n;
  #pour: PourState | undefined;
  /**
   * Starts SETTLED, not moving.
   *
   * An idle scale with nothing on it is stable — that is its normal resting state.
   * Starting at zero made a freshly connected instrument report unstable until six
   * ticks had passed, which refused a tare on an empty pan.
   */
  #settledTicks = STABLE_TICKS;
  #lastTimestamp = 0;

  #connected = true;
  #inCalibration = true;

  constructor(spec: ScaleSpec) {
    this.spec = spec;
  }

  get unit(): 'g' | 'kg' {
    return this.spec.unit;
  }

  /**
   * Begin a pour toward `targetQty`.
   *
   * Landing point depends on mode, matching the prototype's two simulate buttons:
   *   ok   → target + tolerance * 0.4   (comfortably inside the band)
   *   over → target + tolerance * 4.8   (well clear of it)
   *   under→ target - tolerance * 3     (below the band, for the under-dose path)
   */
  startPour(targetQty: string, toleranceQty: string, mode: PourMode = 'ok'): void {
    const target = toMinor(targetQty, this.unit);
    const tolerance = toMinor(toleranceQty, this.unit);
    // Fractional multipliers expressed as exact integer ratios, so the landing
    // point is reproducible rather than subject to a rounding mode.
    const offset =
      mode === 'ok'
        ? (tolerance * 4n) / 10n
        : mode === 'over'
          ? (tolerance * 48n) / 10n
          : -(tolerance * 3n);

    this.#pour = { targetMinor: target, landingNetMinor: target + offset, mode };
    this.#settledTicks = 0;
  }

  stopPour(): void {
    this.#pour = undefined;
  }

  /** Place a known load without pouring — used to seat a container before taring. */
  setGross(qty: string): void {
    this.#grossMinor = toMinor(qty, this.unit);
    this.#pour = undefined;
    this.#settledTicks = STABLE_TICKS;
  }

  /** Zero the net reading against the current load (FR-11). */
  tare(): { tareQty: string } {
    this.#tareMinor = this.#grossMinor;
    return { tareQty: toDecimalString(this.#tareMinor, this.unit) };
  }

  clearTare(): void {
    this.#tareMinor = 0n;
  }

  setConnected(connected: boolean): void {
    this.#connected = connected;
  }

  setCalibration(inCalibration: boolean): void {
    this.#inCalibration = inCalibration;
  }

  /** Reset to an empty, connected, calibrated scale. */
  reset(): void {
    this.#grossMinor = 0n;
    this.#tareMinor = 0n;
    this.#pour = undefined;
    this.#settledTicks = STABLE_TICKS;
    this.#lastTimestamp = 0;
    this.#connected = true;
    this.#inCalibration = true;
  }

  /**
   * Advance the simulation by one tick and return the reading.
   *
   * Deterministic: no timers, no randomness in the ramp. Tests call this directly;
   * the SSE route calls it on an interval.
   */
  tick(now: number = Date.now()): ScaleReading {
    const pour = this.#pour;
    if (pour !== undefined) {
      // Net is what the operator weighs against, so the ramp aims at tare + net.
      const landingGross = this.#tareMinor + pour.landingNetMinor;
      const remaining = landingGross - this.#grossMinor;
      if (absBig(remaining) <= 1n) {
        this.#grossMinor = landingGross;
        this.#settledTicks += 1;
      } else {
        // Decelerating ramp, floored at 1 minor unit so the pour cannot stall short
        // of its landing point.
        const step = maxBig(
          (absBig(pour.targetMinor) * 4n) / 1000n,
          (absBig(remaining) * 55n) / 1000n,
          1n,
        );
        this.#grossMinor += signBig(remaining) * minBig(step, absBig(remaining));
        this.#settledTicks = 0;
      }
    } else {
      this.#settledTicks += 1;
    }

    // Strictly monotonic: two ticks inside the same millisecond must not collide, or
    // a consumer ordering by timestamp would drop one.
    const timestamp = now > this.#lastTimestamp ? now : this.#lastTimestamp + 1;
    this.#lastTimestamp = timestamp;

    const capacityMinor = toMinor(this.spec.capacityQty, this.unit);

    return {
      scaleId: this.spec.scaleId,
      netQty: toDecimalString(this.#grossMinor - this.#tareMinor, this.unit),
      grossQty: toDecimalString(this.#grossMinor, this.unit),
      tareQty: toDecimalString(this.#tareMinor, this.unit),
      unit: this.unit,
      stable: this.#settledTicks >= STABLE_TICKS,
      timestamp,
      inCalibration: this.#inCalibration,
      connected: this.#connected,
      overRange: this.#grossMinor > capacityMinor,
    };
  }
}

export const TICK_INTERVAL_MS = TICK_MS;
