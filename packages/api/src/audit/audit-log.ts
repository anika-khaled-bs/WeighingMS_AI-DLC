import type { Db } from '../db/connection.js';

/**
 * The append-only audit trail — FR-29, NFR-13.
 *
 * ⚠️  **SECURITY: this trail must never become a credential leak.**
 *
 * It records authentication *events*, never authentication *material*. A trail
 * containing PIN hashes or session tokens would be a worse exposure than the
 * credential store itself, because trails are routinely exported and handed to
 * auditors. `redactDetail` enforces that at the only write path.
 *
 * Weight samples are deliberately NOT audited. At 10 Hz a single batch would produce
 * ~36,000 events and bury the dozen that matter. The audit unit is a **confirmed
 * reading**, not a sample.
 */

export type AuditEventType =
  | 'OPERATOR_LOGIN'
  | 'OPERATOR_LOGIN_FAILED'
  | 'OPERATOR_LOGOUT'
  | 'SESSION_RESUMED'
  | 'SUPERVISOR_STEP_UP'
  | 'SUPERVISOR_STEP_UP_FAILED'
  | 'BATCH_SELECTED'
  | 'BATCH_SELECTION_REFUSED'
  | 'BATCH_COMPLETED'
  | 'COMPONENT_STARTED'
  | 'COMPONENT_CONFIRMED'
  | 'COMPONENT_QUIT'
  | 'IDENTITY_VERIFIED'
  | 'IDENTITY_VERIFICATION_FAILED'
  | 'LOT_CAPTURED_MANUALLY'
  | 'CONTAINER_IDENTIFIED'
  | 'TARE_APPLIED'
  /** D-04 chose a different scale from the one the MES proposed. */
  | 'SCALE_SELECTION_DIVERGED'
  | 'RE_TARE'
  | 'OVER_DOSE_DETECTED'
  | 'TOLERANCE_OVERRIDDEN'
  | 'CALIBRATION_BLOCKED'
  | 'DEVICE_UNAVAILABLE'
  | 'DEVICE_RECOVERED'
  | 'CONSUMPTION_POSTED'
  | 'SYNC_QUEUED'
  | 'TICKET_PRINTED'
  | 'TICKET_PRINT_FAILED'
  | 'TRACEABILITY_EXPORTED';

export interface AuditEventInput {
  readonly eventType: AuditEventType;
  readonly actorId?: string | undefined;
  readonly actorRole?: string | undefined;
  readonly batchId?: string | undefined;
  readonly componentId?: string | undefined;
  readonly subject?: string | undefined;
  readonly detail?: Readonly<Record<string, unknown>> | undefined;
  readonly occurredAt?: string | undefined;
}

export interface AuditEvent extends AuditEventInput {
  readonly seq: number;
  readonly occurredAt: string;
  readonly detail: Readonly<Record<string, unknown>>;
}

/**
 * Keys that must never reach the trail.
 *
 * Matched case-insensitively on substrings, because the risk is a caller passing a
 * whole credential object through `detail` without thinking — which is exactly how
 * this kind of leak happens.
 */
const FORBIDDEN_DETAIL_KEYS = [
  'pin',
  'password',
  'passphrase',
  'hash',
  'salt',
  'token',
  'secret',
  'credential',
  'badgeid',
  'badge_id',
  'session',
  'authorization',
  'cookie',
];

export class CredentialInAuditError extends Error {
  constructor(key: string) {
    super(
      `Refusing to write audit detail key "${key}": the audit trail must never carry credential material.`,
    );
    this.name = 'CredentialInAuditError';
  }
}

/**
 * Reject credential-shaped keys rather than silently dropping them.
 *
 * Dropping would be friendlier and worse: the caller would believe the value was
 * recorded, and a reviewer reading the call site would see an audit event that
 * appears to carry more than it does.
 */
export function assertNoCredentials(
  detail: Readonly<Record<string, unknown>>,
  path = '',
): void {
  for (const [key, value] of Object.entries(detail)) {
    const normalised = key.toLowerCase().replace(/[^a-z_]/g, '');
    const hit = FORBIDDEN_DETAIL_KEYS.find((f) => normalised.includes(f));
    if (hit !== undefined) {
      throw new CredentialInAuditError(path === '' ? key : `${path}.${key}`);
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      assertNoCredentials(
        value as Record<string, unknown>,
        path === '' ? key : `${path}.${key}`,
      );
    }
  }
}

export interface AuditLog {
  append(event: AuditEventInput): AuditEvent;
  forBatch(batchId: string): readonly AuditEvent[];
  all(): readonly AuditEvent[];
  count(): number;
}

interface Row {
  readonly seq: number;
  readonly event_type: string;
  readonly occurred_at: string;
  readonly actor_id: string | null;
  readonly actor_role: string | null;
  readonly batch_id: string | null;
  readonly component_id: string | null;
  readonly subject: string | null;
  readonly detail: string;
}

function toEvent(row: Row): AuditEvent {
  return {
    seq: row.seq,
    eventType: row.event_type as AuditEventType,
    occurredAt: row.occurred_at,
    actorId: row.actor_id ?? undefined,
    actorRole: row.actor_role ?? undefined,
    batchId: row.batch_id ?? undefined,
    componentId: row.component_id ?? undefined,
    subject: row.subject ?? undefined,
    detail: JSON.parse(row.detail) as Record<string, unknown>,
  };
}

export function createAuditLog(db: Db): AuditLog {
  const insert = db.prepare<
    [string, string, string | null, string | null, string | null, string | null, string | null, string],
    unknown
  >(`
    INSERT INTO audit_event
      (event_type, occurred_at, actor_id, actor_role, batch_id, component_id, subject, detail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const selectAll = db.prepare<[], Row>('SELECT * FROM audit_event ORDER BY seq');
  const selectBatch = db.prepare<[string], Row>(
    'SELECT * FROM audit_event WHERE batch_id = ? ORDER BY seq',
  );
  const selectBySeq = db.prepare<[number], Row>('SELECT * FROM audit_event WHERE seq = ?');
  const countAll = db.prepare<[], { n: number }>('SELECT COUNT(*) AS n FROM audit_event');

  return {
    append(event: AuditEventInput): AuditEvent {
      const detail = event.detail ?? {};
      assertNoCredentials(detail);

      const occurredAt = event.occurredAt ?? new Date().toISOString();
      const result = insert.run(
        event.eventType,
        occurredAt,
        event.actorId ?? null,
        event.actorRole ?? null,
        event.batchId ?? null,
        event.componentId ?? null,
        event.subject ?? null,
        JSON.stringify(detail),
      );

      // A rowid is an identifier, not a quantity. `coding-standards.md`:
      // "Non-quantities are ordinary numbers — array indices, component sequence,
      // counts, pixel values, sampling intervals." The lint selector cannot tell a
      // rowid from a weight, so the exception is explicit and reviewable.
      // eslint-disable-next-line no-restricted-syntax -- SQLite rowid, not a quantity
      const seq = Number(result.lastInsertRowid);
      const row = selectBySeq.get(seq);
      if (row === undefined) {
        throw new Error('Audit append did not produce a readable row');
      }
      return toEvent(row);
    },

    forBatch(batchId: string): readonly AuditEvent[] {
      return selectBatch.all(batchId).map(toEvent);
    },

    all(): readonly AuditEvent[] {
      return selectAll.all().map(toEvent);
    },

    count(): number {
      return countAll.get()?.n ?? 0;
    },
  };
}
