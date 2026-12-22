/**
 * The station API client.
 *
 * ⚠️  **RULE 5: NOT ONE SCENARIO VALUE APPEARS IN THIS PACKAGE.**
 *
 * Every batch, component, target, tolerance and colour arrives over HTTP. There is
 * no fixture, no seed array and no placeholder. `STEP-19-network.png` is the
 * evidence for this, and a repository check asserts it.
 *
 * ⚠️  **BOUNDARY B5: no business rule lives here.** The server decides eligibility,
 * confirmability and refusal reasons; this file transports those decisions. The
 * tolerance zone in particular is computed server-side and never recomputed here —
 * duplicating the core safety rule in the browser would put it in the least
 * trustworthy place in the system.
 */

export type Zone = 'over' | 'ok' | 'near' | 'under';
export type ComponentProgress = 'pending' | 'active' | 'done';

export interface Session {
  readonly sessionId: string;
  readonly operatorId: string;
  readonly displayName: string;
  readonly role: 'operator' | 'supervisor';
}

export interface ScannerHealth {
  readonly link: 'available' | 'unavailable' | 'unknown';
  /** Whether the degraded login path is permitted right now (D-12). */
  readonly manualEntryPermitted: boolean;
}

export interface QueueEntry {
  readonly batchId: string;
  readonly orderId: string;
  readonly machine: string;
  readonly shade: string;
  readonly status: string;
  readonly selectable: boolean;
  /** Rendered as given. Never derived in the browser. */
  readonly refusalReason: string | null;
}

export interface QueueView {
  readonly entries: readonly QueueEntry[];
  readonly refreshedAt: string | null;
  readonly ageMs: number | null;
  readonly servedFromCache: boolean;
}

export interface WeighView {
  readonly componentId: string;
  readonly name: string;
  readonly code: string;
  readonly colour: string;
  readonly unit: string;
  readonly targetQty: string;
  readonly toleranceQty: string;
  readonly bandMinQty: string;
  readonly bandMaxQty: string;
  /** Presentation parameter for the progress bar. NOT scale capacity. */
  readonly axisMax: string;
  readonly scaleId: string;
  readonly lotId: string | null;
  readonly containerId: string | null;
  readonly liveQty: string | null;
  readonly zone: Zone | null;
  readonly remainingQty: string | null;
  readonly surplusQty: string | null;
  readonly overDose: boolean;
  readonly blockers: readonly string[];
}

export interface ComponentSummary {
  readonly componentId: string;
  readonly name: string;
  readonly code: string;
  readonly colour: string;
  readonly sequence: number;
  readonly unit: string;
}

export interface WeighingRecord {
  readonly componentId: string;
  readonly componentName: string;
  readonly targetQty: string;
  readonly actualQty: string;
  readonly unit: string;
  readonly zone: Zone;
  readonly overridden: boolean;
  readonly lotId: string;
}

export interface ActiveView {
  readonly context: {
    readonly batchId: string;
    readonly orderId: string;
    readonly machine: string;
    readonly shade: string;
    readonly upstreamMissing: boolean;
  } | null;
  readonly view: WeighView | null;
  readonly progress: readonly { componentId: string; state: ComponentProgress }[];
  readonly components?: readonly ComponentSummary[];
  readonly records?: readonly WeighingRecord[];
}

export interface StatusView {
  readonly orgatex: {
    readonly link: string;
    readonly cacheAgeMs: number | null;
    readonly pendingSyncCount: number;
  };
  readonly scale: { readonly link: string; readonly label: string; readonly inCalibration: boolean };
  readonly scanner: ScannerHealth;
  readonly printer: { readonly connected: boolean; readonly queued: number };
  readonly stationTime: string;
}

/** A live weight frame. The zone arrives decided. */
export interface WeightFrame {
  readonly liveQty: string | null;
  readonly zone: Zone | null;
  readonly remainingQty: string | null;
  readonly surplusQty: string | null;
  readonly overDose: boolean;
  readonly blockers: readonly string[];
  readonly stable: boolean;
  readonly transportLagMs: number;
  readonly sentAt: number;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly body: unknown,
  ) {
    super(`${code} (${String(status)})`);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  /**
   * A POST that declares `Content-Type: application/json` and sends nothing is
   * rejected by Fastify with a bare 400 "Bad Request" before the route runs.
   *
   * Found by the Step 29 end-to-end run: four bodyless POSTs — complete, print,
   * quit, logout, next-batch — all failed this way, and the symptom was a
   * "Bad Request" alert on a screen whose own request had succeeded. Nothing in
   * the unit tests could catch it, because they call the services directly.
   */
  const needsBody = init?.method === 'POST' && init.body === undefined;
  const response = await fetch(path, {
    ...init,
    ...(needsBody ? { body: '{}' } : {}),
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code =
      typeof body === 'object' && body !== null && 'error' in body
        ? String(body.error)
        : 'REQUEST_FAILED';
    throw new ApiError(response.status, code, body);
  }
  return body as T;
}

export const api = {
  session: (): Promise<{ session: Session | null; scanner: ScannerHealth }> =>
    request('/api/session'),

  login: (badgeId: string, pin: string): Promise<{ session: Session }> =>
    request('/api/session/login', {
      method: 'POST',
      body: JSON.stringify({ badgeId, pin }),
    }),

  /** Degraded path — refused by the server unless the scanner is down (ADR-8). */
  loginManual: (operatorId: string, pin: string): Promise<{ session: Session }> =>
    request('/api/session/login-manual', {
      method: 'POST',
      body: JSON.stringify({ operatorId, pin }),
    }),

  logout: (): Promise<{ ok: boolean }> =>
    request('/api/session/logout', { method: 'POST' }),

  queue: (): Promise<QueueView> => request('/api/queue'),

  selectBatch: (batchId: string, input: 'scan' | 'touch'): Promise<unknown> =>
    request(`/api/batches/${encodeURIComponent(batchId)}/select`, {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),

  active: (): Promise<ActiveView> => request('/api/active'),

  status: (): Promise<StatusView> => request('/api/status'),

  verify: (payload: string): Promise<unknown> =>
    request('/api/weighing/verify', { method: 'POST', body: JSON.stringify({ payload }) }),

  prepare: (body: {
    lotId?: string;
    containerId?: string;
    entry?: 'scan' | 'manual';
  }): Promise<unknown> =>
    request('/api/weighing/prepare', { method: 'POST', body: JSON.stringify(body) }),

  tare: (scaleId: string, retare: boolean): Promise<unknown> =>
    request(`/api/scales/${encodeURIComponent(scaleId)}/tare`, {
      method: 'POST',
      body: JSON.stringify({ retare }),
    }),

  confirm: (override?: {
    supervisorBadgeId: string;
    supervisorPin: string;
    reason: string;
  }): Promise<unknown> =>
    request('/api/weighing/confirm', {
      method: 'POST',
      body: JSON.stringify(override ?? {}),
    }),

  quit: (): Promise<unknown> => request('/api/weighing/quit', { method: 'POST' }),

  complete: (): Promise<{
    summary: {
      totalDispensedKg: string;
      allWithinTolerance: boolean;
      overriddenCount: number;
      records: readonly WeighingRecord[];
    };
    preview: string;
    pendingSync: number;
  }> => request('/api/batches/complete', { method: 'POST' }),

  print: (): Promise<{ state: string }> =>
    request('/api/tickets/print', { method: 'POST' }),

  nextBatch: (): Promise<unknown> => request('/api/batches/next', { method: 'POST' }),
};

/**
 * Subscribe to the live weight stream.
 *
 * `EventSource`, not polling. NFR-01 allows 200 ms end to end and the sampling
 * interval alone spends ~100 ms, so a poll interval cannot fit (ADR-4).
 * Reconnection is automatic, which is the feature that matters.
 */
export function subscribeWeight(
  onFrame: (frame: WeightFrame, renderLagMs: number) => void,
): () => void {
  const source = new EventSource('/api/weight/stream');

  /**
   * Client-side silence timeout.
   *
   * The server sends an explicit unavailable frame when the device goes quiet,
   * but it cannot do so if the connection itself is what failed. Without this,
   * the browser keeps rendering its last frame — the stale-value failure, one
   * layer up from where it was guarded.
   *
   * 2 s is ~40 missed samples at 20 Hz: long enough to ride out a hiccup, short
   * enough to satisfy the 5 s reporting requirement.
   */
  const SILENCE_MS = 2_000;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;

  const unavailable: WeightFrame = {
    liveQty: null,
    zone: null,
    remainingQty: null,
    surplusQty: null,
    overDose: false,
    blockers: ['SCALE_DISCONNECTED'],
    stable: false,
    transportLagMs: 0,
    sentAt: 0,
  };

  const armSilence = (): void => {
    if (silenceTimer !== undefined) clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      onFrame(unavailable, 0);
    }, SILENCE_MS);
  };

  armSilence();

  source.onmessage = (event: MessageEvent<string>) => {
    const frame = JSON.parse(event.data) as WeightFrame;
    armSilence();
    // The render half of the NFR-01 budget, measured against the transport half
    // the server already stamped. Skipped for a synthesised unavailable frame,
    // which has no server timestamp.
    onFrame(frame, frame.sentAt === 0 ? 0 : Date.now() - frame.sentAt);
  };
  // A stream error is indistinguishable from a dead instrument, and should be.
  // The server reports device state separately on /api/status.
  return () => {
    if (silenceTimer !== undefined) clearTimeout(silenceTimer);
    source.close();
  };
}
