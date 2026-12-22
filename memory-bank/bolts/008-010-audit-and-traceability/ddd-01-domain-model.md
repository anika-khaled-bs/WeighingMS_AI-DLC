---
stage: model
bolt: 008-010-audit-and-traceability
created: 2026-12-22T16:10:00Z
---

## Static Model: audit trail

Story `001-append-audit-events`. FR-29, NFR-13.

### Entities

- **`AuditEvent`**: `{ seq, eventType, occurredAt, actorId?, actorRole?, batchId?,
  componentId?, subject?, detail }`
  - Identity is `seq`, a **monotonic sequence independent of wall-clock time**.
  - **Immutable once appended.** There is no update operation, and none may be added.

### Value Objects

- **`AuditEventType`**: a **closed** enumeration of 28 types. Closed so that adding
  one is a deliberate migration rather than a free-text string diverging quietly
  across call sites.
- **`AuditDetail`**: a JSON object of context. **Must never carry credential
  material.**

### Aggregates

**None.** The trail is a flat append-only log, not an aggregate — a consistency
boundary would imply something could be invalidated, and nothing here ever changes.

### Domain Events

None. The trail *is* the event record; it does not emit further events.

### Repository Interfaces

- **`AuditLog`**: `append` · `forBatch` · `all` · `count`.
  - **No `update`, no `delete`.** Their absence is the design.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| A-1 | Append-only, enforced by the **database** | "Append-only" as a property of today's code is destroyed by the first hurried UPDATE |
| A-2 | Ordering by monotonic sequence, not timestamp | An operator correcting the station clock must not be able to reorder history |
| A-3 | **No credential material, ever** | Trails are routinely exported to auditors; one carrying PIN hashes is a worse exposure than the credential store |
| A-4 | Durable before the triggering action is acknowledged | An unaudited confirmation must not be reported as confirmed |
| A-5 | Weight samples are **not** audited | At 10 Hz a batch yields ~36,000 events and buries the dozen that matter |
| A-6 | Events carry **copies** of identifying fields | The trail must stay readable when a referenced row is gone |

### Ubiquitous Language

- **Audit event**: a durable record that something happened.
- **Actor**: the person who caused it. Absent for system-originated events.
- **Detail**: contextual data. Never credentials.
