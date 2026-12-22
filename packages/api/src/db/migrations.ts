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
  {
    version: 2,
    name: 'orgatex_cache',
    up: `
      -- CACHED MES DATA — NON-AUTHORITATIVE (DR-03).
      --
      -- These tables are a read-through convenience so weighing can continue when
      -- OrgaTEX is unreachable (NFR-03). They are NEVER a second source of truth
      -- (C-01): where the cache and the MES disagree, the MES wins.
      --
      -- The separation is structural, not conventional. Every cached table is named
      -- \`cached_*\` and carries \`refreshed_at\`, so no query can mistake it for
      -- WeighingMS-mastered data, and staleness is always answerable.
      CREATE TABLE cached_batch (
        batch_id      TEXT PRIMARY KEY,
        order_id      TEXT NOT NULL,
        machine       TEXT NOT NULL,
        shade         TEXT NOT NULL,
        status        TEXT NOT NULL,
        refreshed_at  TEXT NOT NULL
      ) STRICT;

      CREATE TABLE cached_component (
        batch_id        TEXT NOT NULL REFERENCES cached_batch(batch_id) ON DELETE CASCADE,
        component_id    TEXT NOT NULL,
        code            TEXT NOT NULL,
        name            TEXT NOT NULL,
        colour          TEXT NOT NULL,
        sequence        INTEGER NOT NULL,

        -- Quantities are TEXT. SQLite's REAL is IEEE-754 and would undo NFR-16 at
        -- the first write.
        target_qty      TEXT NOT NULL,
        tolerance_qty   TEXT NOT NULL,
        unit            TEXT NOT NULL CHECK (unit IN ('g','kg')),

        scale_id        TEXT NOT NULL,
        -- Progress-bar axis maximum. NOT scale capacity (Finding 10.5).
        axis_max        TEXT NOT NULL,
        lot_id          TEXT NOT NULL,
        container_id    TEXT NOT NULL,
        tare_qty        TEXT NOT NULL,
        refreshed_at    TEXT NOT NULL,

        PRIMARY KEY (batch_id, component_id)
      ) STRICT;

      CREATE INDEX idx_cached_component_seq ON cached_component (batch_id, sequence);

      -- When each cached collection was last successfully refreshed. The UI must be
      -- able to show staleness honestly rather than implying freshness.
      CREATE TABLE cache_refresh (
        collection    TEXT PRIMARY KEY,
        refreshed_at  TEXT NOT NULL,
        outcome       TEXT NOT NULL CHECK (outcome IN ('success','failure')),
        detail        TEXT NOT NULL DEFAULT ''
      ) STRICT;
    `,
  },
  {
    version: 3,
    name: 'sync_queue',
    up: `
      -- Deferred OrgaTEX postings — FR-31, NFR-03.
      --
      -- WeighingMS-MASTERED (no cached_ prefix): this is the station's own record
      -- of work it owes the MES, not a copy of MES state.
      --
      -- Durable on disk, not in memory. An in-memory queue loses a completed
      -- batch's consumption to a restart, which is exactly the outage scenario the
      -- queue exists for.
      CREATE TABLE sync_entry (
        -- Monotonic creation order. Postings for one batch must not arrive
        -- interleaved with another's, and ordering must survive a clock change.
        seq               INTEGER PRIMARY KEY AUTOINCREMENT,

        -- Deterministic and stable across restarts. Paired with the MES's
        -- idempotency handling, this is what makes retry safe: a crash between post
        -- and acknowledgement is the normal route to a duplicate.
        idempotency_key   TEXT NOT NULL UNIQUE,

        batch_id          TEXT NOT NULL,
        component_id      TEXT NOT NULL,

        -- Quantity as TEXT. REAL is IEEE-754 (NFR-16).
        actual_qty        TEXT NOT NULL,
        unit              TEXT NOT NULL CHECK (unit IN ('g','kg')),
        lot_id            TEXT NOT NULL,
        operator_id       TEXT NOT NULL,
        overridden        INTEGER NOT NULL DEFAULT 0,
        recorded_at       TEXT NOT NULL,

        state             TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sent','dead')),
        attempts          INTEGER NOT NULL DEFAULT 0,
        last_attempt_at   TEXT,
        last_error        TEXT,
        -- Earliest next attempt. Backoff, so a dead MES is not hammered.
        next_attempt_at   TEXT NOT NULL
      ) STRICT;

      CREATE INDEX idx_sync_pending ON sync_entry (state, next_attempt_at, seq);
      CREATE INDEX idx_sync_batch   ON sync_entry (batch_id, seq);
    `,
  },
  {
    version: 4,
    name: 'identity',
    up: `
      -- Operators and their credentials. WeighingMS-MASTERED.
      --
      -- NFR-03 requires a full batch to be weighable offline, so authentication
      -- MUST be local. No cloud identity provider can satisfy AC-09.
      CREATE TABLE operator (
        operator_id   TEXT PRIMARY KEY,
        display_name  TEXT NOT NULL,
        role          TEXT NOT NULL CHECK (role IN ('operator','supervisor')),
        badge_id      TEXT NOT NULL UNIQUE,
        enabled       INTEGER NOT NULL DEFAULT 1,
        created_at    TEXT NOT NULL
      ) STRICT;

      -- SECURITY: the PIN is stored ONLY as a salted scrypt hash.
      --
      -- A PIN has very low entropy, so the KDF cost parameter is the only thing
      -- between a stolen database and every operator's PIN. See ADR-5.
      CREATE TABLE credential (
        operator_id   TEXT PRIMARY KEY REFERENCES operator(operator_id) ON DELETE CASCADE,
        kdf           TEXT NOT NULL,
        salt          TEXT NOT NULL,
        hash          TEXT NOT NULL,
        params        TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      ) STRICT;

      -- Sessions persist so an interrupted batch can resume (NFR-06). Without
      -- this, resume would attribute the work to nobody.
      CREATE TABLE session (
        session_id      TEXT PRIMARY KEY,
        operator_id     TEXT NOT NULL REFERENCES operator(operator_id),
        started_at      TEXT NOT NULL,
        last_active_at  TEXT NOT NULL,
        ended_at        TEXT,
        end_reason      TEXT
      ) STRICT;

      CREATE INDEX idx_session_active ON session (ended_at, last_active_at);

      -- Failed attempts, for rate limiting. Keyed on badge rather than operator
      -- so an unknown badge is throttled too — otherwise the lockout itself
      -- becomes a badge oracle.
      CREATE TABLE login_attempt (
        seq           INTEGER PRIMARY KEY AUTOINCREMENT,
        badge_hash    TEXT NOT NULL,
        attempted_at  TEXT NOT NULL,
        succeeded     INTEGER NOT NULL
      ) STRICT;

      CREATE INDEX idx_login_attempt ON login_attempt (badge_hash, attempted_at);
    `,
  },
  {
    version: 5,
    name: 'station_state',
    up: `
      -- The station's own working state. WeighingMS-MASTERED.
      --
      -- Persisted rather than held in memory because NFR-06 requires an
      -- interrupted session to resume, and a restart mid-batch must not lose the
      -- operator's place or re-open a component already confirmed.
      CREATE TABLE active_batch (
        -- One row. A station weighs one batch at a time.
        id              INTEGER PRIMARY KEY CHECK (id = 1),
        batch_id        TEXT NOT NULL,
        operator_id     TEXT NOT NULL,
        selected_at     TEXT NOT NULL,
        selection_input TEXT NOT NULL CHECK (selection_input IN ('scan','touch')),
        -- Set when the MES stops listing a batch that is being weighed. Reported
        -- to the operator rather than silently dropped (ADR-3 open risk).
        upstream_missing INTEGER NOT NULL DEFAULT 0
      ) STRICT;

      -- Per-component preconditions gathered before a weighing may be confirmed.
      --
      -- Separate from the confirmed record (unit 009): this is mutable working
      -- state, that is immutable evidence. Conflating them would put a mutable
      -- row next to an append-only one and invite the wrong kind of update.
      CREATE TABLE component_state (
        batch_id          TEXT NOT NULL,
        component_id      TEXT NOT NULL,
        verified_code     TEXT,
        verified_at       TEXT,
        lot_id            TEXT,
        lot_entry         TEXT CHECK (lot_entry IN ('scan','manual')),
        container_id      TEXT,
        container_entry   TEXT CHECK (container_entry IN ('scan','manual')),
        -- Quantities as TEXT (NFR-16). Master tare is what the container SHOULD
        -- weigh; measured is what the scale actually reported. Both are kept —
        -- one value alone cannot distinguish a wrong container from a drifting
        -- scale.
        master_tare_qty   TEXT,
        measured_tare_qty TEXT,
        tare_applied_at   TEXT,
        PRIMARY KEY (batch_id, component_id)
      ) STRICT;
    `,
  },
  {
    version: 6,
    name: 'weighing_record',
    up: `
      -- THE PRODUCT'S OUTPUT.
      --
      -- Everything else exists to produce these rows. The UI is how they are made;
      -- this is what is actually delivered.
      --
      -- IMMUTABLE ONCE WRITTEN (DR-02). Enforced by triggers, as with audit_event:
      -- omitting an update method is necessary but not sufficient, because a
      -- hand-written UPDATE is one keystroke away. A correction is a NEW record
      -- referencing the original, never an edit.
      CREATE TABLE weighing_record (
        record_id          TEXT PRIMARY KEY,
        batch_id           TEXT NOT NULL,
        component_id       TEXT NOT NULL,

        -- Material identity, for traceability. Copies, not references: the record
        -- must stay readable if the cached recipe is refreshed away.
        dyestuff_code      TEXT NOT NULL,
        component_name     TEXT NOT NULL,
        lot_id             TEXT NOT NULL,
        container_id       TEXT NOT NULL,

        -- Quantities as TEXT (NFR-16).
        target_qty         TEXT NOT NULL,
        tolerance_qty      TEXT NOT NULL,
        actual_qty         TEXT NOT NULL,
        tare_qty           TEXT NOT NULL,
        unit               TEXT NOT NULL CHECK (unit IN ('g','kg')),

        -- The verdict AS RECORDED. Never recomputed later: an override-confirmed
        -- record is out of tolerance, and recomputation would print a
        -- contradiction or, worse, a falsehood against a changed tolerance.
        zone               TEXT NOT NULL CHECK (zone IN ('over','ok','near','under')),
        overridden         INTEGER NOT NULL DEFAULT 0,
        override_by        TEXT,
        override_reason    TEXT,

        -- How reliably it was measured. Without these, a calibration problem
        -- discovered later cannot be scoped to the affected batches.
        scale_id           TEXT NOT NULL,
        in_calibration     INTEGER NOT NULL,

        operator_id        TEXT NOT NULL,
        recorded_at        TEXT NOT NULL,

        -- Set on the SUPERSEDED record when a correction is made. The original is
        -- retained; both are part of the trail.
        superseded_by      TEXT REFERENCES weighing_record(record_id),
        corrects           TEXT REFERENCES weighing_record(record_id)
      ) STRICT;

      CREATE INDEX idx_record_batch ON weighing_record (batch_id, recorded_at);
      CREATE INDEX idx_record_lot   ON weighing_record (lot_id);
      CREATE UNIQUE INDEX idx_record_active
        ON weighing_record (batch_id, component_id)
        WHERE superseded_by IS NULL;

      -- Append-only, with ONE exception: linking a superseded record forward to
      -- its correction. Anything else is refused.
      CREATE TRIGGER weighing_record_no_update
        BEFORE UPDATE ON weighing_record
        WHEN NOT (
          OLD.superseded_by IS NULL
          AND NEW.superseded_by IS NOT NULL
          AND OLD.record_id = NEW.record_id
          AND OLD.actual_qty = NEW.actual_qty
          AND OLD.zone = NEW.zone
          AND OLD.operator_id = NEW.operator_id
          AND OLD.recorded_at = NEW.recorded_at
        )
        BEGIN
          SELECT RAISE(ABORT, 'weighing_record is immutable: a correction is a new record');
        END;

      CREATE TRIGGER weighing_record_no_delete
        BEFORE DELETE ON weighing_record
        BEGIN
          SELECT RAISE(ABORT, 'weighing_record is immutable: DELETE is not permitted');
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
