/**
 * The training scenario.
 *
 * ⚠️  THIS IS THE ONLY PLACE SCENARIO DATA EXISTS.
 *
 * Workbook Rule 5: dummy integrations are real development artifacts, and scenario
 * data must never be hard-coded into UI components. Every figure the operator sees
 * originates here and reaches the station over HTTP.
 *
 * Values come from the prototype's component array
 * (docs/customize-weighing-station.html lines 677-683) and the batch context named in
 * Workbook Step 17. That array is HARNESS data — a plausible demo, not FCI's
 * confirmed recipe. It is reused as a *scenario*, never as agreed requirements.
 *
 * All quantities are STRINGS. A JSON number is an IEEE-754 double, so a decimal that
 * survived storage would be destroyed in transit (NFR-16).
 */

export type BatchStatus = 'QUEUED' | 'RELEASED' | 'WEIGHING' | 'COMPLETE';

export interface SeedComponent {
  /** Line identifier within the recipe. */
  readonly id: string;
  /**
   * Material code — THE KEY FOR IDENTITY VERIFICATION.
   *
   * Note `DYE-4471-B` carries code `DYE-1180` while `DYE-4471-Y` carries code
   * `DYE-4471`. The id prefix is NOT a reliable key. This mismatch is inherited from
   * the prototype and is PRESERVED DELIBERATELY: matching on the id prefix would
   * accept the wrong material, and this is the cheapest available proof that
   * verification (FR-07) keys on `code`.
   */
  readonly code: string;
  readonly name: string;
  readonly colour: string;
  readonly sequence: number;
  readonly targetQty: string;
  readonly toleranceQty: string;
  readonly unit: 'g' | 'kg';
  readonly scaleId: string;
  /**
   * Progress-bar axis maximum — A PRESENTATION PARAMETER, NOT SCALE CAPACITY.
   *
   * Finding 10.5. On a 3 kg capacity axis, Yellow RGB's ±0.5 g band would span 0.03%
   * of the bar and vanish. Scale capacity lives on the scale, not here.
   */
  readonly axisMax: string;
  readonly lotId: string;
  readonly containerId: string;
  readonly tareQty: string;
}

export interface SeedBatch {
  readonly batchId: string;
  readonly orderId: string;
  readonly machine: string;
  readonly shade: string;
  readonly status: BatchStatus;
  readonly components: readonly SeedComponent[];
}

const B24187_COMPONENTS: readonly SeedComponent[] = [
  {
    id: 'DYE-4471-B',
    code: 'DYE-1180',
    name: 'Remazol Brill. Blue RSPL',
    colour: '#1f4fa8',
    sequence: 1,
    targetQty: '1240.0',
    toleranceQty: '6.0',
    unit: 'g',
    scaleId: 'SCALE-3KG',
    axisMax: '1600',
    lotId: '2026-0341',
    containerId: 'C-09',
    tareQty: '214',
  },
  {
    id: 'DYE-2204-R',
    code: 'DYE-2204',
    name: 'Remazol Red RB',
    colour: '#b8253a',
    sequence: 2,
    targetQty: '386.0',
    toleranceQty: '2.0',
    unit: 'g',
    scaleId: 'SCALE-3KG',
    axisMax: '520',
    lotId: '2026-0298',
    containerId: 'C-11',
    tareQty: '214',
  },
  {
    id: 'DYE-4471-Y',
    code: 'DYE-4471',
    name: 'Remazol Yellow RGB',
    colour: '#d9a520',
    sequence: 3,
    targetQty: '94.0',
    toleranceQty: '0.5',
    unit: 'g',
    scaleId: 'SCALE-3KG',
    axisMax: '125',
    lotId: '2026-0387',
    containerId: 'C-12',
    tareQty: '214',
  },
  {
    id: 'AUX-0101',
    code: 'AUX-0101',
    name: 'Sodium Sulphate',
    colour: '#c9d2dc',
    sequence: 4,
    targetQty: '24.000',
    toleranceQty: '0.120',
    unit: 'kg',
    scaleId: 'SCALE-32KG',
    axisMax: '32',
    lotId: '2026-0112',
    containerId: 'D-03',
    tareQty: '1.850',
  },
  {
    id: 'AUX-0107',
    code: 'AUX-0107',
    name: 'Soda Ash',
    colour: '#e4eaf0',
    sequence: 5,
    targetQty: '9.600',
    toleranceQty: '0.048',
    unit: 'kg',
    scaleId: 'SCALE-32KG',
    axisMax: '14',
    lotId: '2026-0155',
    containerId: 'D-05',
    tareQty: '1.850',
  },
];

/**
 * The batch queue.
 *
 * Workbook Step 19 names four batches. Statuses are varied deliberately so FR-02
 * (reject selection of a batch not released) has something to refuse, and so the
 * station's D-06 rule — only RELEASED and WEIGHING are selectable — is demonstrable
 * rather than theoretical.
 */
export const SEED_BATCHES: readonly SeedBatch[] = [
  {
    batchId: 'B-24187',
    orderId: 'SO-9931',
    machine: 'JET-04',
    shade: 'Teal 4C',
    status: 'RELEASED',
    components: B24187_COMPONENTS,
  },
  {
    batchId: 'B-24188',
    orderId: 'SO-9931',
    machine: 'JET-04',
    shade: 'Teal 4C',
    status: 'QUEUED',
    components: B24187_COMPONENTS,
  },
  {
    batchId: 'B-24190',
    orderId: 'SO-9944',
    machine: 'JET-07',
    shade: 'Navy 2B',
    status: 'RELEASED',
    components: B24187_COMPONENTS,
  },
  {
    batchId: 'B-24191',
    orderId: 'SO-9951',
    machine: 'JET-02',
    shade: 'Crimson 7A',
    status: 'QUEUED',
    components: B24187_COMPONENTS,
  },
];
