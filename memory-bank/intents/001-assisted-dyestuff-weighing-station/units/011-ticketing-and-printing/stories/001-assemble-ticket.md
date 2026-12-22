---
id: 001-assemble-ticket
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-assemble-ticket

## User Story

**As a** dyehouse operator
**I want** a ticket assembled from what I actually weighed
**So that** the paper travelling with the container matches the container's contents

## Requirements

FR-27 · DR-02 · NFR-16

## Acceptance Criteria

- [ ] **Given** a completed batch, **When** a ticket is assembled, **Then** it contains batch, order, machine, shade, date, operator and one line per component
- [ ] **Given** each component line, **When** assembled, **Then** it shows name, target, actual, unit and the **recorded** verdict
- [ ] **Given** a ticket, **When** assembled, **Then** it **never recomputes a tolerance verdict** — it reports the one that was recorded (DR-02)
- [ ] **Given** a batch with an override, **When** assembled, **Then** the ticket reports it as **overridden**, not as within tolerance
- [ ] **Given** quantities, **When** rendered, **Then** they use the recorded decimal values at per-unit precision

## UI/UX Impact

The ticket preview in view 3. **The prototype's ticket is invented and says so** — *"Label content is invented"* (line 612). Its field shape is reused as the **default configuration**, but nothing in it is inherited as agreed content.

## API Dependencies

`009-weighing-session` confirmed records, via `010-audit-and-traceability` story 002.

## Test Expectations

- Assemble a ticket for a completed B-24187; assert all five component lines
- A test that the verdict is **read from the record, not recomputed**
- An override test asserting the ticket says overridden
- A decimal test asserting `1241.5` and `24.000` render exactly

## Technical Notes

- Recomputing the verdict would be subtly wrong: an override-confirmed record is out of tolerance, so recomputation would print `OUT OF TOLERANCE` where the record says `OVERRIDDEN`, or worse, recompute within a changed tolerance and print a falsehood
- Only confirmed records feed the ticket. A quit component contributes nothing
- `ALL WITHIN TOLERANCE` is printed only when every line is genuinely within tolerance — derived, never asserted

## Dependencies

### Requires
- 009/004-record-confirmed-weighing, 007/006-complete-batch

### Enables
- 002-configurable-layout, 003-print-ticket

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Incomplete batch | Ticket refused; a partial ticket would misrepresent the container |
| Batch with a corrected record | The correction is what prints; the original is retained in the record |
| Component weighed by a different operator | Per-line operator shown where they differ |
| Batch completed offline | Ticket assembles normally; sync state noted |

## Out of Scope

- Layout and rendering — story 002
- Dispatch — story 003
