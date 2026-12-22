---
id: 004-select-batch-by-touch
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-select-batch-by-touch

## User Story

**As a** dyehouse operator
**I want** to start a batch by touching its row in the queue
**So that** I can still work when the scanner is down or the label is unreadable

## Requirements

FR-03 · FR-02 · FR-33 · NFR-07

## Acceptance Criteria

- [ ] **Given** an eligible batch row, **When** touched, **Then** it is selected and the station advances to view 2
- [ ] **Given** an ineligible row, **When** touched, **Then** the refusal reason is shown and no selection occurs
- [ ] **Given** any row, **When** rendered, **Then** its touch target is **at least 15 mm** (NFR-07)
- [ ] **Given** a touch selection, **When** audited, **Then** the input method is recorded as touch
- [ ] **Given** the scanner is unavailable, **When** the operator must start work, **Then** this path is fully sufficient on its own

## UI/UX Impact

Makes view 1's queue rows interactive. **In the prototype no row has a click handler at all** (Finding 2.1) — the list is decoration. This is new behaviour, and the hit areas must be sized for gloves, not for a mouse.

## API Dependencies

Same selection endpoint as story 003 — one operation, two inputs.

## Test Expectations

- Touch an eligible row, assert selection and transition
- Touch an ineligible row, assert refusal and no state change
- **A measured touch-target test ≥15 mm**, part of Step 28 UI validation
- Assert touch and scan selection produce **identical** resulting state

## Technical Notes

- This is the scanner-failure fallback (FR-33), so it cannot depend on the scanner in any way
- 15 mm is a physical measure, not pixels — it depends on the panel's DPI, so the test must convert rather than assume
- Converges on story 003's operation; the only difference recorded is the input method

## Dependencies

### Requires
- 002-batch-eligibility

### Enables
- 005-batch-context, and the FR-33 degradation path

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Mistouch on an adjacent row | Mitigated by target size and spacing; selection is confirmable before the batch starts |
| Touch during a queue refresh | Resolved against the batch id, not the row index — **a refresh must never reorder under a finger** |
| Double touch | Collapsed to one selection |
| Touch while a batch is active | Refused with the active batch named |

## Out of Scope

- Queue rendering — story 001
