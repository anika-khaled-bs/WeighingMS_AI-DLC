import {
  quantity,
  selectScale,
  type Quantity,
  type ScaleCapability,
} from '@weighingms/shared';
import type { AuditLog } from '../audit/audit-log.js';
import type { ScalePort, ScaleReading, ScaleSpec } from '../adapters/scale/port.js';

/**
 * Scale integration — FR-11, FR-12 routing, FR-14, FR-15, FR-30.
 *
 * The kernel owns the selection *rule*; this owns the *registry* and the *routing*.
 * That split is what keeps the kernel free of I/O.
 */

export type ScaleLinkState = 'connected' | 'disconnected' | 'never-connected';

export interface ScaleHealth {
  readonly scaleId: string;
  readonly label: string;
  readonly link: ScaleLinkState;
  readonly inCalibration: boolean;
  readonly overRange: boolean;
  readonly lastReadingAt: number | undefined;
}

/**
 * Why weighing cannot proceed.
 *
 * Four distinct reasons, deliberately. Disconnected, uncalibrated, unstable and
 * over-range imply four different operator actions; a single generic "scale
 * problem" would send them to the wrong one.
 */
export type WeighingBlock =
  | { readonly kind: 'SCALE_DISCONNECTED'; readonly scaleId: string }
  | { readonly kind: 'SCALE_UNCALIBRATED'; readonly scaleId: string }
  | { readonly kind: 'SCALE_UNSTABLE'; readonly scaleId: string }
  | { readonly kind: 'SCALE_OVER_RANGE'; readonly scaleId: string }
  | { readonly kind: 'NO_SUITABLE_SCALE'; readonly reason: string };

export interface LiveReading {
  readonly reading: ScaleReading;
  /** Milliseconds between the device stamping the sample and the station seeing it. */
  readonly transportLagMs: number;
  readonly receivedAt: number;
}

export interface ScaleService {
  /** Load the capability registry from the devices. */
  loadRegistry(): Promise<readonly ScaleSpec[]>;
  /** Load the registry if it is not already populated. Safe to call repeatedly. */
  ensureRegistry(): Promise<readonly ScaleSpec[]>;
  registry(): readonly ScaleSpec[];
  /** Kernel rule (D-04) applied to the loaded registry. */
  routeComponent(
    target: Quantity,
    tare: Quantity,
  ): { ok: true; scaleId: string; label: string } | { ok: false; reason: string };
  /** Begin streaming a scale. Replaces any existing subscription. */
  /**
   * Begin streaming a scale. Returns a token identifying THIS subscription.
   *
   * The token exists because two SSE connections overlap whenever the active
   * component changes: the browser opens the new stream before the server has
   * noticed the old one closing. Without it, the closing connection's cleanup
   * tears down the subscription the new one just created, and the readout goes
   * dead with no error anywhere.
   */
  watch(scaleId: string, onReading: (live: LiveReading) => void): number;
  /** Notified when the device goes quiet. Cleared by `stopWatching`. */
  onSilence(handler: () => void): void;
  /** Stops only if `token` still owns the current subscription. */
  stopWatching(token?: number): void;
  latest(): LiveReading | undefined;
  /** Zero the scale against the current load (FR-11). */
  tare(scaleId: string, operatorId: string, isRetare: boolean): Promise<
    { ok: true; tareQty: string } | { ok: false; reason: string }
  >;
  /** Everything that would prevent a confirmation right now. */
  blockingReason(scaleId: string): WeighingBlock | undefined;
  health(scaleId: string): ScaleHealth;
}

export function createScaleService(port: ScalePort, audit: AuditLog): ScaleService {
  let specs: readonly ScaleSpec[] = [];
  let latestReading: LiveReading | undefined;
  let unsubscribe: (() => void) | undefined;
  let watching: string | undefined;
  const silent = new Set<string>();
  let silenceHandler: (() => void) | undefined;
  let watchToken = 0;

  function specFor(scaleId: string): ScaleSpec | undefined {
    return specs.find((s) => s.scaleId === scaleId);
  }

  return {
    async loadRegistry(): Promise<readonly ScaleSpec[]> {
      const result = await port.listScales();
      if (result.ok) specs = result.value;
      return specs;
    },

    async ensureRegistry(): Promise<readonly ScaleSpec[]> {
      // The set of scales bolted to a station does not change while it runs, so
      // one successful load is enough. A failed load leaves `specs` empty and is
      // retried on the next call rather than cached as "no scales exist".
      if (specs.length > 0) return specs;
      return this.loadRegistry();
    },

    registry(): readonly ScaleSpec[] {
      return specs;
    },

    routeComponent(target: Quantity, tare: Quantity) {
      // Capabilities are converted into the component's unit so the kernel compares
      // like with like. Capacity is the INSTRUMENT's limit, never the progress
      // bar's axis maximum.
      const unit = target.unit;
      const capabilities: ScaleCapability[] = specs
        .filter((s) => s.unit === unit)
        .map((s) => ({
          scaleId: s.scaleId,
          label: s.label,
          capacity: quantity(s.capacityQty, s.unit),
          resolution: quantity(s.resolutionQty, s.unit),
        }));

      const selection = selectScale(target, tare, capabilities);
      if (!selection.ok) {
        return { ok: false as const, reason: selection.reason };
      }
      return {
        ok: true as const,
        scaleId: selection.scale.scaleId,
        label: selection.scale.label,
      };
    },

    watch(scaleId: string, onReading: (live: LiveReading) => void): number {
      unsubscribe?.();
      latestReading = undefined;
      watching = scaleId;
      silent.delete(scaleId);
      watchToken += 1;
      const token = watchToken;

      unsubscribe = port.subscribe(scaleId, {
        onReading: (reading) => {
          const receivedAt = Date.now();
          silent.delete(scaleId);
          const live: LiveReading = {
            reading,
            // The transport half of the NFR-01 budget. Measured, not assumed.
            transportLagMs: receivedAt - reading.timestamp,
            receivedAt,
          };
          latestReading = live;
          onReading(live);
          // NOTE: the stream is deliberately NOT logged and NOT audited. At 20 Hz
          // it would produce ~36,000 events per batch and bury everything else.
        },
        onSilence: () => {
          if (!silent.has(scaleId)) {
            silent.add(scaleId);
            audit.append({
              eventType: 'DEVICE_UNAVAILABLE',
              subject: scaleId,
              detail: { device: 'scale', detectedBy: 'sample-arrival timeout' },
            });
          }
          // The last value is discarded, NOT retained. A stale number on a large,
          // confident readout is worse than no number: the operator trusts it.
          latestReading = undefined;
          silenceHandler?.();
        },
      });

      return token;
    },

    onSilence(handler: () => void): void {
      silenceHandler = handler;
    },

    stopWatching(token?: number): void {
      // A late cleanup from a superseded connection must not tear down the
      // subscription that replaced it.
      if (token !== undefined && token !== watchToken) return;
      silenceHandler = undefined;
      unsubscribe?.();
      unsubscribe = undefined;
      watching = undefined;
      latestReading = undefined;
    },

    latest(): LiveReading | undefined {
      return latestReading;
    },

    async tare(scaleId: string, operatorId: string, isRetare: boolean) {
      const result = await port.tare(scaleId);
      if (!result.ok) {
        return { ok: false as const, reason: result.failure.kind };
      }
      // Re-taring mid-component changes what was measured, so it is an audited
      // event rather than a silent one.
      audit.append({
        eventType: isRetare ? 'RE_TARE' : 'TARE_APPLIED',
        actorId: operatorId,
        subject: scaleId,
        detail: { tareQty: result.value.tareQty },
      });
      return { ok: true as const, tareQty: result.value.tareQty };
    },

    blockingReason(scaleId: string): WeighingBlock | undefined {
      const live = latestReading;

      // No reading at all, or a reading from a different scale, means the station
      // cannot see a weight. Fail closed: it must not permit a record claiming a
      // measurement it does not have.
      if (live === undefined || live.reading.scaleId !== scaleId) {
        return { kind: 'SCALE_DISCONNECTED', scaleId };
      }
      if (!live.reading.connected) {
        return { kind: 'SCALE_DISCONNECTED', scaleId };
      }
      // Calibration is checked before stability: an uncalibrated scale that happens
      // to be settled is still unusable, and reporting "unstable" would send the
      // operator to wait rather than to call a technician.
      if (!live.reading.inCalibration) {
        return { kind: 'SCALE_UNCALIBRATED', scaleId };
      }
      if (live.reading.overRange) {
        return { kind: 'SCALE_OVER_RANGE', scaleId };
      }
      if (!live.reading.stable) {
        return { kind: 'SCALE_UNSTABLE', scaleId };
      }
      return undefined;
    },

    health(scaleId: string): ScaleHealth {
      const spec = specFor(scaleId);
      const live = latestReading;
      const seen = live !== undefined && live.reading.scaleId === scaleId;

      let link: ScaleLinkState;
      if (seen && live.reading.connected) {
        link = 'connected';
      } else if (silent.has(scaleId) || watching === scaleId) {
        link = 'disconnected';
      } else {
        link = 'never-connected';
      }

      return {
        scaleId,
        label: spec?.label ?? scaleId,
        link,
        inCalibration: seen ? live.reading.inCalibration : true,
        overRange: seen ? live.reading.overRange : false,
        lastReadingAt: seen ? live.receivedAt : undefined,
      };
    },
  };
}
