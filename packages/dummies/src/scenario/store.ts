import { SEED_BATCHES, type SeedBatch } from './seed.js';

/**
 * Mutable scenario state, reloadable to its initial condition.
 *
 * Demos must be repeatable (story 005 of this unit), so the seed is deep-copied on
 * load rather than handed out by reference — otherwise a consumption posting would
 * mutate the fixture and the second run of a demo would differ from the first.
 */

export interface ConsumptionLine {
  readonly componentId: string;
  readonly actualQty: string;
  readonly unit: string;
  readonly lotId: string;
  readonly operatorId: string;
  readonly overridden?: boolean;
  readonly recordedAt: string;
}

export interface StoredConsumption extends ConsumptionLine {
  readonly batchId: string;
  readonly idempotencyKey: string;
  readonly receivedAt: string;
}

interface State {
  batches: SeedBatch[];
  /** Keyed by idempotency key, which is what makes a retry safe (FR-26). */
  consumption: Map<string, StoredConsumption>;
}

function freshState(): State {
  return {
    batches: structuredClone(SEED_BATCHES) as SeedBatch[],
    consumption: new Map(),
  };
}

let state: State = freshState();

/** Reset to the initial scenario. Repeatable demos depend on this. */
export function reload(): void {
  state = freshState();
}

export function allBatches(): readonly SeedBatch[] {
  return state.batches;
}

export function findBatch(batchId: string): SeedBatch | undefined {
  return state.batches.find((b) => b.batchId === batchId);
}

export function setBatchStatus(batchId: string, status: SeedBatch['status']): boolean {
  const index = state.batches.findIndex((b) => b.batchId === batchId);
  if (index === -1) return false;
  const existing = state.batches[index];
  if (existing === undefined) return false;
  state.batches[index] = { ...existing, status };
  return true;
}

/**
 * Record a consumption posting.
 *
 * Returns whether the posting was newly stored. A repeat of the same idempotency key
 * is accepted and ignored: duplicate consumption would corrupt MES stock, and a
 * crash-retry is the normal route to one.
 */
export function recordConsumption(entry: StoredConsumption): { created: boolean } {
  if (state.consumption.has(entry.idempotencyKey)) {
    return { created: false };
  }
  state.consumption.set(entry.idempotencyKey, entry);
  return { created: true };
}

export function consumptionFor(batchId: string): readonly StoredConsumption[] {
  return [...state.consumption.values()].filter((c) => c.batchId === batchId);
}

export function allConsumption(): readonly StoredConsumption[] {
  return [...state.consumption.values()];
}
