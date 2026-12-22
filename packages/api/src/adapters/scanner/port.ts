/**
 * The scanner adapter port — IR-07.
 *
 * A real scanner returns ONLY A STRING. All meaning is added by the station
 * (`scanner/classify.ts`), which is why the Dummy Scanner classifies nothing: a
 * helpful dummy would leave the station with no classification code at all.
 *
 * ⚠️  Scan payloads are credentials when they are badges. They must never be logged.
 */

export interface RawScan {
  readonly payload: string;
  readonly timestamp: number;
}

export type ScannerFailure =
  | { readonly kind: 'UNAVAILABLE'; readonly message: string }
  | { readonly kind: 'REJECTED'; readonly message: string };

export type ScannerResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: ScannerFailure };

export interface ScannerPort {
  /** Trigger a scan. Present so a demo can drive the device without hardware. */
  scan(payload: string): Promise<ScannerResult<RawScan>>;
  status(): Promise<ScannerResult<{ connected: boolean }>>;
}
