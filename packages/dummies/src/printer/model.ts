/**
 * The simulated ticket printer.
 *
 * Stores payloads as OPAQUE bytes. It must not parse or pretty-print them, or layout
 * bugs would be invisible — the stored payload is the golden file that proves the
 * ticket preview matches what would actually print.
 *
 * The printer language is undecided because the real printer is unspecified. The
 * dummy accepts anything, which is correct: choosing ZPL now would be inventing a
 * requirement.
 */

export interface PrintJob {
  readonly jobId: string;
  readonly ticketId: string;
  readonly payload: string;
  readonly acceptedAt: string;
}

const MAX_PAYLOAD_BYTES = 64 * 1024;

export type PrintOutcome =
  | { readonly ok: true; readonly job: PrintJob }
  | { readonly ok: false; readonly error: string; readonly message: string };

export class SimulatedPrinter {
  #connected = true;
  #jobs: PrintJob[] = [];
  #sequence = 0;

  get connected(): boolean {
    return this.#connected;
  }

  setConnected(connected: boolean): void {
    this.#connected = connected;
  }

  /**
   * Accept a payload for printing.
   *
   * A printer fault and a malformed payload are reported DIFFERENTLY. One needs a
   * technician, the other a developer; a single generic error would send the
   * operator to the wrong one.
   */
  print(ticketId: string, payload: string): PrintOutcome {
    if (typeof ticketId !== 'string' || ticketId.length === 0) {
      return {
        ok: false,
        error: 'INVALID_TICKET',
        message: 'ticketId is required',
      };
    }
    if (typeof payload !== 'string') {
      return {
        ok: false,
        error: 'INVALID_PAYLOAD',
        message: 'payload must be a string',
      };
    }
    if (Buffer.byteLength(payload, 'utf8') > MAX_PAYLOAD_BYTES) {
      return {
        ok: false,
        error: 'PAYLOAD_TOO_LARGE',
        message: `payload exceeds ${String(MAX_PAYLOAD_BYTES)} bytes`,
      };
    }
    // Checked after payload validation so the two failures stay distinguishable.
    if (!this.#connected) {
      return {
        ok: false,
        error: 'PRINTER_UNAVAILABLE',
        message: 'Printer is not responding',
      };
    }

    this.#sequence += 1;
    const job: PrintJob = {
      jobId: `JOB-${String(this.#sequence).padStart(4, '0')}`,
      ticketId,
      payload,
      acceptedAt: new Date().toISOString(),
    };
    this.#jobs.push(job);
    return { ok: true, job };
  }

  /**
   * Every job, including repeats of one ticket.
   *
   * Reprints are legitimate and must stay individually observable — two jobs for one
   * ticket is normal after a printer fault, and collapsing them would hide it.
   */
  jobs(): readonly PrintJob[] {
    return this.#jobs;
  }

  jobsForTicket(ticketId: string): readonly PrintJob[] {
    return this.#jobs.filter((j) => j.ticketId === ticketId);
  }

  reset(): void {
    this.#connected = true;
    this.#jobs = [];
    this.#sequence = 0;
  }
}
