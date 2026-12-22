/**
 * The simulated barcode scanner.
 *
 * Emits RAW payloads and classifies nothing. That is deliberate: a real scanner
 * returns only a string, and a dummy that classified would hide the fact that all
 * meaning is added by the station (unit 005-scanner-integration). Building against a
 * helpful dummy would leave the station with no classification code at all.
 *
 * Scan payloads are credentials when they are badges. They are NEVER logged
 * (`coding-standards.md`).
 */

export interface ScanEvent {
  readonly payload: string;
  readonly timestamp: number;
}

type Subscriber = (event: ScanEvent) => void;

/** Rejected above this length rather than passed to a consumer. */
const MAX_PAYLOAD_LENGTH = 256;

export class SimulatedScanner {
  #subscribers = new Set<Subscriber>();
  #connected = true;
  #lastTimestamp = 0;
  #history: ScanEvent[] = [];

  get connected(): boolean {
    return this.#connected;
  }

  setConnected(connected: boolean): void {
    this.#connected = connected;
  }

  subscribe(subscriber: Subscriber): () => void {
    this.#subscribers.add(subscriber);
    return () => this.#subscribers.delete(subscriber);
  }

  /**
   * Trigger a scan.
   *
   * Returns the event, or an error describing why it was refused. A disconnected
   * scanner refuses rather than silently dropping — the station must be able to tell
   * "no scan happened" from "the scanner is dead" (FR-33).
   */
  scan(payload: string, now: number = Date.now()): ScanEvent | { error: string } {
    if (!this.#connected) {
      return { error: 'SCANNER_DISCONNECTED' };
    }
    if (payload.length === 0) {
      return { error: 'EMPTY_PAYLOAD' };
    }
    if (payload.length > MAX_PAYLOAD_LENGTH) {
      return { error: 'PAYLOAD_TOO_LONG' };
    }

    const timestamp = now > this.#lastTimestamp ? now : this.#lastTimestamp + 1;
    this.#lastTimestamp = timestamp;

    const event: ScanEvent = { payload, timestamp };
    this.#history.push(event);
    // No subscriber is not an error: a scan with nothing awaiting it is simply
    // dropped, never queued to fire unexpectedly later.
    for (const subscriber of this.#subscribers) subscriber(event);
    return event;
  }

  /** Scans since the last reset. Inspection only; not part of a real scanner. */
  history(): readonly ScanEvent[] {
    return this.#history;
  }

  reset(): void {
    this.#connected = true;
    this.#lastTimestamp = 0;
    this.#history = [];
    this.#subscribers.clear();
  }
}
