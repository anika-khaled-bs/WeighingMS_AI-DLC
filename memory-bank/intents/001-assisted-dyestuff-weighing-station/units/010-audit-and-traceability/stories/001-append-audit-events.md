---
id: 001-append-audit-events
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-append-audit-events

## User Story

**As a** quality manager
**I want** every significant action at the station recorded in an append-only trail
**So that** what happened during a batch can be reconstructed afterwards, including the things that went wrong

## Requirements

**FR-29** · **NFR-13** · DR-02

## Acceptance Criteria

- [ ] **Given** any auditable action, **When** it occurs, **Then** an `AuditEvent` is appended with type, actor, subject, time and context
- [ ] **Given** an appended event, **When** modification or deletion is attempted, **Then** it is **refused** — the trail is append-only
- [ ] **Given** the event types, **When** enumerated, **Then** they are a **closed set**, so a new event type is a deliberate addition rather than a free-text string
- [ ] **Given** an event, **When** appended, **Then** it is durable **before** the triggering action is acknowledged
- [ ] **Given** any event, **When** written, **Then** it contains **no credential material** — no PIN, hash, token or session id
- [ ] **Given** the weight stream, **When** it flows, **Then** **individual samples are not audited** — only confirmed readings

## UI/UX Impact

None directly. Audited events include several the operator causes — quit, re-tare, failed verification, override, failed login — so the trail is a record of the UI's use.

## API Dependencies

None external. Local SQLite, authoritative (DR-01).

## Test Expectations

- One test per event type asserting append and content
- **An immutability test**: update and delete both refused at the persistence layer
- **A log-hygiene test asserting no credential material appears in any event** — grep the written events in the test
- A durability test: crash after the triggering action, assert the event survives
- A test asserting weight samples are **not** audited, so the trail stays readable

## Technical Notes

- **Security — the audit trail must not become a credential leak.** It records authentication *events*, never authentication *material*. A trail containing PIN hashes would be a worse exposure than the credential store itself, because trails are routinely exported and shared with auditors.
- Append-only is enforced in the schema with no update path — no ORM means no generic `save()` that could rewrite history.
- Auditing weight samples at 10 Hz would produce ~36,000 events per batch and bury the dozen that matter. **Confirmed readings** are the audit unit; the stream is not.
- Durability before acknowledgement pairs with 009/004 — the record and its audit event are atomic.

## Dependencies

### Requires
- None — dependency-free sink, which is why it is Wave 1

### Enables
- Every unit that audits anything: 006, 007, 008, 009, 011

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Audit append fails | **The triggering action fails** — an unaudited confirmation must not be acknowledged |
| Disk full | Confirmations refused rather than performed unaudited |
| Clock skew | Monotonic sequence alongside wall-clock time, so ordering survives a clock change |
| Very high event rate | Bounded by design, since samples are excluded |
| Event referencing a deleted entity | Events carry copies of identifying fields, not only references — the trail must stay readable |

## Out of Scope

- Log shipping or external SIEM integration
- Retention policy — not specified by FCI; **not invented here**
