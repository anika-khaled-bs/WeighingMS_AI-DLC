/**
 * The printer adapter port — IR-07.
 *
 * The adapter emits a NEUTRAL payload. The concrete printer language (ZPL,
 * ESC/POS, raw text) is an adapter concern, chosen when the printer is known —
 * picking one now would be inventing a requirement, since the real printer is
 * unspecified.
 */

export type PrinterFailure =
  | { readonly kind: 'UNAVAILABLE'; readonly message: string }
  | { readonly kind: 'REJECTED'; readonly message: string };

export type PrinterResult =
  | { readonly ok: true; readonly jobId: string }
  | { readonly ok: false; readonly failure: PrinterFailure };

export interface PrinterPort {
  print(ticketId: string, payload: string): Promise<PrinterResult>;
  status(): Promise<{ connected: boolean; queueDepth: number }>;
}
