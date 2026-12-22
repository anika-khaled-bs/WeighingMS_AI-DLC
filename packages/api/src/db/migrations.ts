import type { Db } from './connection.js';

/**
 * Schema migrations, applied in order and recorded so they run once.
 *
 * Hand-written SQL per `data-stack.md`. Each migration is immutable once shipped:
 * editing one that has already run on a station would leave two stations with
 * different schemas and the same version number.
 */

interface Migration {
  readonly version: number;
  readonly name: string;
  readonly up: string;
}

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'audit_event',
    up: `
      CREATE TABLE audit_event (
        -- Monotonic within the database, independent of wall-clock time. Ordering
        -- must survive a clock change; an operator correcting the station clock
        -- must not be able to reorder history.
        seq              INTEGER PRIMARY KEY AUTOINCREMENT,

        -- Closed enumeration, enforced by CHECK rather than convention. A new event
        -- type is then a deliberate migration, not a free-text string that quietly
        -- diverges across call sites.
        event_type       TEXT NOT NULL CHECK (event_type IN (
                           'OPERATOR_LOGIN',
                           'OPERATOR_LOGIN_FAILED',
                           'OPERATOR_LOGOUT',
                           'SESSION_RESUMED',
                           'SUPERVISOR_STEP_UP',
                           'SUPERVISOR_STEP_UP_FAILED',
                           'BATCH_SELECTED',
                           'BATCH_SELECTION_REFUSED',
                           'BATCH_COMPLETED',
                           'COMPONENT_STARTED',
                           'COMPONENT_CONFIRMED',
                           'COMPONENT_QUIT',
                           'IDENTITY_VERIFIED',
                           'IDENTITY_VERIFICATION_FAILED',
                           'LOT_CAPTURED_MANUALLY',
                           'CONTAINER_IDENTIFIED',
                           'TARE_APPLIED',
                           'RE_TARE',
                           'OVER_DOSE_DETECTED',
                           'TOLERANCE_OVERRIDDEN',
                           'CALIBRATION_BLOCKED',
                           'DEVICE_UNAVAILABLE',
                           'DEVICE_RECOVERED',
                           'CONSUMPTION_POSTED',
                           'SYNC_QUEUED',
                           'TICKET_PRINTED',
                           'TICKET_PRINT_FAILED',
                           'TRACEABILITY_EXPORTED'
                         )),

        occurred_at      TEXT NOT NULL,

        -- Who caused it. Null only for system-originated events such as device
        -- recovery, which have no actor.
        actor_id         TEXT,
        actor_role       TEXT,

        -- What it was about. Copies of identifying fields rather than foreign keys
        -- alone: the trail must stay readable if the referenced row is gone.
        batch_id         TEXT,
        component_id     TEXT,
        subject          TEXT,

        -- Free-form context as JSON. MUST NOT contain credential material.
        detail           TEXT NOT NULL DEFAULT '{}'
      ) STRICT;

      CREATE INDEX idx_audit_batch ON audit_event (batch_id, seq);
      CREATE INDEX idx_audit_type  ON audit_event (event_type, seq);
      CREATE INDEX idx_audit_time  ON audit_event (occurred_at);

      -- Append-only, enforced by the DATABASE rather than by discipline.
      --
      -- This is the mechanism behind DR-02. Without it, "append-only" is a property
      -- of the code that happens to be written today, and the first UPDATE added in
      -- a hurry silently destroys the guarantee. With no ORM there is no generic
      -- save() that could rewrite a row, but a hand-written UPDATE is still one
      -- keystroke away.
      CREATE TRIGGER audit_event_no_update
        BEFORE UPDATE ON audit_event
        BEGIN
          SELECT RAISE(ABORT, 'audit_event is append-only: UPDATE is not permitted');
        END;

      CREATE TRIGGER audit_event_no_delete
        BEFORE DELETE ON audit_event
        BEGIN
          SELECT RAISE(ABORT, 'audit_event is append-only: DELETE is not permitted');
        END;
    `,
  },
];

export function migrate(db: Db): { applied: number[] } {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migration (
      version    INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      applied_at TEXT NOT NULL
    ) STRICT;
  `);

  const alreadyApplied = new Set(
    db
      .prepare<[], { version: number }>('SELECT version FROM schema_migration')
      .all()
      .map((row) => row.version),
  );

  const applied: number[] = [];
  const record = db.prepare(
    'INSERT INTO schema_migration (version, name, applied_at) VALUES (?, ?, ?)',
  );

  for (const migration of MIGRATIONS) {
    if (alreadyApplied.has(migration.version)) continue;
    // Each migration and its bookkeeping commit together, so a crash mid-migration
    // cannot leave the schema applied but unrecorded.
    db.transaction(() => {
      db.exec(migration.up);
      record.run(migration.version, migration.name, new Date().toISOString());
    })();
    applied.push(migration.version);
  }

  return { applied };
}
