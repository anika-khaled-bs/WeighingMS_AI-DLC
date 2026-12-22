---
id: 004-record-confirmed-weighing
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-record-confirmed-weighing

## User Story

**As a** quality manager
**I want** each confirmed weighing stored permanently and unchangeably
**So that** the batch record is evidence rather than an editable note

## Requirements

**DR-01** · **DR-02** · FR-29 · NFR-13 · NFR-16

## Acceptance Criteria

- [ ] **Given** an accepted confirmation, **When** recorded, **Then** a `WEIGHING_RECORD` is written durably **before** the operator is told it succeeded
- [ ] **Given** a record, **When** written, **Then** it contains component, dyestuff code, lot, container, target, tolerance, actual, unit, zone verdict, tare used, scale id, calibration state, operator and timestamp
- [ ] **Given** a written record, **When** modification is attempted, **Then** it is **refused** — records are immutable (DR-02)
- [ ] **Given** a correction is needed, **When** made, **Then** it is a **new record referencing the original**, never an edit
- [ ] **Given** a recorded quantity, **When** read back, **Then** it is **exactly** the confirmed value with no precision loss
- [ ] **Given** a crash immediately after confirmation, **When** the station restarts, **Then** the record is present — durability is not deferred

## UI/UX Impact

Drives the component rail's `done` state and the actual shown against each component. Once a component shows as done, the prototype's `select()` refuses to reopen it (line 719) — consistent with immutability, and that behaviour is honoured.

## API Dependencies

None external. Local SQLite is authoritative (DR-01). Posting to OrgaTEX is a **separate, later** step (unit 003).

## Test Expectations

- A completeness test asserting every required field is present
- **An immutability test**: any update attempt is refused at the persistence layer, not just the service layer
- A correction test asserting a new record links to the original and both survive
- **A crash-durability test**: kill the process after confirm, restart, assert the record exists
- A decimal fidelity test: `1241.5 g` round-trips exactly

## Technical Notes

- **The record is the product's output.** The UI is how it is produced; this is what is actually delivered to FCI
- Durability before acknowledgement is the ordering that matters: telling the operator "confirmed" and then losing it is the worst available failure
- Immutability is enforced in the schema and by the absence of any update path — not by discipline. **No ORM** means no generic `save()` that could overwrite a row
- Recording calibration state and scale id per record is what lets a later-discovered instrument problem be scoped to affected batches

## Dependencies

### Requires
- 003-confirm-within-tolerance, 010/001 audit append

### Enables
- 005-component-progression, 007/006 completion, 003/003 posting, 011 ticket

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Disk full | Confirmation **refused** — never acknowledged without a durable write |
| Duplicate confirmation for one component | Second refused as already-recorded |
| Record written, audit append fails | Treated as a failed confirmation; the two are atomic |
| Clock skew | Station timestamps are authoritative and monotonic within a session |
| Override-confirmed record | Recorded with the override, its authoriser and its reason |

## Out of Scope

- Posting to OrgaTEX — unit 003
- Ticket generation — unit 011
