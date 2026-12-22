/**
 * The scale adapter port — IR-07.
 *
 * ALL access to a balance passes through this interface. The station never holds a
 * scale URL or protocol detail outside `adapters/scale`.
 *
 * ⚠️  A TRAINING CONTRACT. The real instruments' interface is unspecified; this
 * shape is modelled on the Dummy Scale so the station can be built against a
 * replaceable seam.
 *
 * Weights cross this boundary as DECIMAL STRINGS (NFR-16).
 */

export interface ScaleReading {
  readonly scaleId: string;
  /** Net of tare — what the operator weighs against. */
  readonly netQty: string;
  readonly grossQty: string;
  readonly tareQty: string;
  readonly unit: 'g' | 'kg';
  /** False while the value is moving. A reading must not be confirmed on it. */
  readonly stable: boolean;
  /** Device clock, milliseconds. Used to measure transport lag (NFR-01). */
  readonly timestamp: number;
  readonly inCalibration: boolean;
  readonly connected: boolean;
  readonly overRange: boolean;
}

export interface ScaleSpec {
  readonly scaleId: string;
  readonly label: string;
  /** Physical instrument capacity. NOT the progress bar's axis maximum. */
  readonly capacityQty: string;
  readonly resolutionQty: string;
  readonly unit: 'g' | 'kg';
}

export type ScaleFailure =
  | { readonly kind: 'UNREACHABLE'; readonly message: string }
  | { readonly kind: 'UNSTABLE'; readonly message: string }
  | { readonly kind: 'REJECTED'; readonly message: string }
  | { readonly kind: 'UNKNOWN_SCALE'; readonly message: string };

export type ScaleResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: ScaleFailure };

/** Cancels a subscription. */
export type Unsubscribe = () => void;

export interface ScalePort {
  listScales(): Promise<ScaleResult<readonly ScaleSpec[]>>;
  readWeight(scaleId: string): Promise<ScaleResult<ScaleReading>>;
  tare(scaleId: string): Promise<ScaleResult<{ tareQty: string }>>;
  /**
   * Subscribe to the live weight stream.
   *
   * `onReading` fires per sample at >= 10 Hz. `onSilence` fires when no sample has
   * arrived within the timeout — which is how a disconnected instrument presents,
   * since a real scale being unplugged sends nothing rather than announcing itself.
   */
  subscribe(
    scaleId: string,
    handlers: {
      onReading: (reading: ScaleReading) => void;
      onSilence: () => void;
    },
  ): Unsubscribe;
}
