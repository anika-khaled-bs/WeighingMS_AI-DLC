/**
 * The OrgaTEX adapter port — IR-07.
 *
 * ALL access to the MES passes through this interface. No other module may hold an
 * OrgaTEX URL or client. That is what makes the real-MES swap a configuration change
 * rather than a rewrite, and it is enforced by an architectural test, not by custom.
 *
 * ⚠️  This shape is a TRAINING CONTRACT modelled on the Dummy OrgaTEX. The brief's
 * integration questions are unresolved and the real interface will differ — which is
 * precisely why the station depends on this port and never on the dummy.
 *
 * Quantities cross this boundary as DECIMAL STRINGS. A JSON number is an IEEE-754
 * double, so a value that survived storage would be destroyed in transit (NFR-16).
 */

export type BatchStatus = 'QUEUED' | 'RELEASED' | 'WEIGHING' | 'COMPLETE';

export interface RemoteBatch {
  readonly batchId: string;
  readonly orderId: string;
  readonly machine: string;
  readonly shade: string;
  readonly status: BatchStatus;
}

export interface RemoteComponent {
  readonly id: string;
  /** Material code — the key for identity verification. NOT the id prefix. */
  readonly code: string;
  readonly name: string;
  readonly colour: string;
  readonly sequence: number;
  readonly targetQty: string;
  readonly toleranceQty: string;
  readonly unit: 'g' | 'kg';
  readonly scaleId: string;
  /** Progress-bar axis maximum. NOT scale capacity. */
  readonly axisMax: string;
  readonly lotId: string;
  readonly containerId: string;
  readonly tareQty: string;
}

export interface RemoteRecipe {
  readonly batchId: string;
  readonly components: readonly RemoteComponent[];
}

export interface ConsumptionPosting {
  readonly batchId: string;
  readonly componentId: string;
  readonly actualQty: string;
  readonly unit: string;
  readonly lotId: string;
  readonly operatorId: string;
  readonly overridden?: boolean;
  readonly recordedAt: string;
  /**
   * Deterministic and stable across restarts.
   *
   * A crash between post and acknowledgement is the normal route to a retry, and
   * duplicate consumption corrupts MES stock. The key is what makes retry safe.
   */
  readonly idempotencyKey: string;
}

/**
 * Why a call failed.
 *
 * `UNREACHABLE` is distinguished from `REJECTED` because they demand different
 * responses: unreachable means fall back to cache and queue for sync (FR-31);
 * rejected means the data is wrong and retrying it forever would loop.
 */
export type OrgatexFailure =
  | { readonly kind: 'UNREACHABLE'; readonly message: string }
  | { readonly kind: 'REJECTED'; readonly status: number; readonly message: string }
  | { readonly kind: 'MALFORMED'; readonly message: string };

export type OrgatexResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: OrgatexFailure };

export interface OrgatexPort {
  fetchBatches(): Promise<OrgatexResult<readonly RemoteBatch[]>>;
  fetchBatch(batchId: string): Promise<OrgatexResult<RemoteBatch>>;
  fetchRecipe(batchId: string): Promise<OrgatexResult<RemoteRecipe>>;
  postConsumption(posting: ConsumptionPosting): Promise<OrgatexResult<{ duplicate: boolean }>>;
}
