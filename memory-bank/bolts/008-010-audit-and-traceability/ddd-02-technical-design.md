---
stage: design
bolt: 008-010-audit-and-traceability
created: 2026-12-22T16:15:00Z
---

## Technical Design: audit trail

### Architecture Pattern

A repository over SQLite with **hand-written SQL and no ORM**, per `data-stack.md`.
The two are one decision: an ORM maps a decimal column to a JavaScript `number` and
reintroduces floating point at the persistence boundary.

### Data Model

```sql
audit_event (
  seq          INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type   TEXT NOT NULL CHECK (event_type IN (...28 values...)),
  occurred_at  TEXT NOT NULL,
  actor_id     TEXT, actor_role TEXT,
  batch_id     TEXT, component_id TEXT, subject TEXT,
  detail       TEXT NOT NULL DEFAULT '{}'
) STRICT;
```

`STRICT` so SQLite enforces column types rather than accepting anything.

**Append-only is enforced by triggers**, not by the repository's shape:

```sql
CREATE TRIGGER audit_event_no_update BEFORE UPDATE ... RAISE(ABORT, ...);
CREATE TRIGGER audit_event_no_delete BEFORE DELETE ... RAISE(ABORT, ...);
```

This is the mechanism behind DR-02. Omitting the public `update` method is necessary
but not sufficient — a hand-written UPDATE elsewhere in the codebase is one keystroke
away, and the trigger is what stops it.

### Durability

WAL journal mode with `synchronous = FULL` (NFR-05). FULL is slower than NORMAL and
that is the point: the alternative is telling an operator "confirmed" and losing the
record to a dyehouse power cut.

### Security Design

| Concern | Approach |
|---|---|
| **Credential leakage** | `assertNoCredentials` walks `detail` recursively and **throws** on any key matching a credential-shaped name. Applied at the single write path |
| Why throw rather than redact | Dropping silently would leave the caller believing the value was recorded, and a reviewer seeing an event that appears to carry more than it does |
| Export exposure | Trails go to auditors. This is the reason A-3 is enforced mechanically rather than by review |

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-29 / NFR-13 | The trail itself |
| NFR-05 | WAL + `synchronous = FULL` |
| DR-02 | Triggers |
| NFR-16 | Quantities in `detail` are decimal **strings**; no numeric columns hold a quantity |
