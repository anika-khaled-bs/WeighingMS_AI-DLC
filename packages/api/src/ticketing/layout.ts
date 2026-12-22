/**
 * Ticket layout — NFR-14: "layout is configuration, not code".
 *
 * FCI will change this label. That is near-certain, and it must not be a release.
 * No field, label or dimension is a compiled constant.
 */

export type TicketFieldSource =
  | 'batchId' | 'orderId' | 'machine' | 'shade' | 'operatorId'
  | 'completedAt' | 'totalDispensed' | 'verdict' | 'barcode';

export interface TicketField {
  readonly source: TicketFieldSource;
  readonly label: string;
}

export interface TicketLineField {
  readonly source: 'name' | 'code' | 'lotId' | 'containerId' | 'target' | 'actual' | 'verdict';
  readonly label: string;
  readonly width: number;
}

export interface BarcodeConfig {
  /**
   * What the barcode encodes.
   *
   * ⚠️  **UNDECIDED.** The prototype's barcode encodes nothing whatsoever — it is
   * 52 bars from a linear-congruential generator, drawn purely for appearance
   * (lines 848-856). What the real barcode should carry (batch id alone? batch
   * plus component? a URL? a check digit?) and in what symbology is an open item
   * carried from the System Context.
   *
   * Expressed as a template over ticket fields so answering the question later is
   * a configuration change rather than a code change — which is also exactly what
   * NFR-14 asks for. That is why the open item does not block this bolt.
   */
  readonly payloadTemplate: string;
  readonly symbology: string;
}

export interface TicketLayout {
  readonly name: string;
  readonly widthChars: number;
  readonly header: readonly TicketField[];
  readonly lineColumns: readonly TicketLineField[];
  readonly footer: readonly TicketField[];
  readonly barcode: BarcodeConfig;
  /** Externalised for translation (NFR-11). English for this build. */
  readonly strings: Readonly<Record<string, string>>;
}

export class InvalidLayoutError extends Error {
  constructor(problem: string) {
    super(`Invalid ticket layout: ${problem}`);
    this.name = 'InvalidLayoutError';
  }
}

const VALID_HEADER_SOURCES = new Set<string>([
  'batchId', 'orderId', 'machine', 'shade', 'operatorId',
  'completedAt', 'totalDispensed', 'verdict', 'barcode',
]);
const VALID_LINE_SOURCES = new Set<string>([
  'name', 'code', 'lotId', 'containerId', 'target', 'actual', 'verdict',
]);

/**
 * Validate at LOAD, not at print time.
 *
 * A layout error discovered when the operator presses Print is a production
 * stoppage; discovered at startup it is a configuration fix.
 */
export function validateLayout(layout: TicketLayout): void {
  if (layout.widthChars < 20) {
    throw new InvalidLayoutError('widthChars must be at least 20');
  }
  for (const field of [...layout.header, ...layout.footer]) {
    if (!VALID_HEADER_SOURCES.has(field.source)) {
      throw new InvalidLayoutError(`unknown field source "${field.source}"`);
    }
  }
  for (const column of layout.lineColumns) {
    if (!VALID_LINE_SOURCES.has(column.source)) {
      throw new InvalidLayoutError(`unknown line column "${column.source}"`);
    }
    if (column.width < 1) {
      throw new InvalidLayoutError(`column "${column.source}" has no width`);
    }
  }
  const lineWidth = layout.lineColumns.reduce((sum, c) => sum + c.width + 1, 0);
  if (lineWidth > layout.widthChars) {
    throw new InvalidLayoutError(
      `line columns total ${String(lineWidth)} chars, exceeding the ${String(layout.widthChars)}-char label`,
    );
  }

  const template = layout.barcode.payloadTemplate;
  for (const token of template.matchAll(/\{(\w+)\}/g)) {
    const name = token[1] ?? '';
    if (!VALID_HEADER_SOURCES.has(name)) {
      throw new InvalidLayoutError(`barcode template references unknown field "${name}"`);
    }
  }
}

/**
 * The default layout.
 *
 * Shape taken from the prototype's ticket, which **says of itself** that its
 * content is invented (line 612). Reused as a starting configuration; nothing in
 * it is inherited as agreed content.
 */
export const DEFAULT_LAYOUT: TicketLayout = {
  name: 'weighingms-default',
  widthChars: 42,
  header: [
    { source: 'batchId', label: 'BATCH' },
    { source: 'orderId', label: 'ORDER' },
    { source: 'machine', label: 'MACHINE' },
    { source: 'shade', label: 'SHADE' },
    { source: 'operatorId', label: 'OPERATOR' },
    { source: 'completedAt', label: 'COMPLETED' },
  ],
  lineColumns: [
    { source: 'name', label: 'COMPONENT', width: 20 },
    { source: 'target', label: 'TARGET', width: 9 },
    { source: 'actual', label: 'ACTUAL', width: 9 },
  ],
  footer: [
    { source: 'totalDispensed', label: 'TOTAL' },
    { source: 'verdict', label: 'RESULT' },
  ],
  barcode: {
    payloadTemplate: '{batchId}',
    symbology: 'CODE128',
  },
  strings: {
    withinTolerance: 'ALL WITHIN TOLERANCE',
    notWithinTolerance: 'CONTAINS OVERRIDDEN COMPONENTS',
    lineVerdictOk: 'OK',
    lineVerdictOverridden: 'OVERRIDDEN',
  },
};
