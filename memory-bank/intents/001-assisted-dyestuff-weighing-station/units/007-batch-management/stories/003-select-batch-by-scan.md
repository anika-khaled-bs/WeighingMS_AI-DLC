---
id: 003-select-batch-by-scan
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-select-batch-by-scan

## User Story

**As a** dyehouse operator
**I want** to start a batch by scanning its work card
**So that** I cannot start the wrong batch by mistouching a list with gloves on

## Requirements

FR-03 · FR-02 · NFR-07

## Acceptance Criteria

- [ ] **Given** view 1 is shown, **When** a batch label is scanned, **Then** the matching batch is selected if eligible
- [ ] **Given** a scanned batch id not in the queue, **When** scanned, **Then** it is refused as unknown, naming the scanned value
- [ ] **Given** a scanned batch that is ineligible, **When** scanned, **Then** the **same refusal reasoning as touch selection** applies — one rule, two input paths
- [ ] **Given** a successful selection, **When** it completes, **Then** the station advances to view 2 with the batch context loaded
- [ ] **Given** a selection, **When** it occurs, **Then** it is audited with the operator and the input method

## UI/UX Impact

The scan prompt on view 1 — the prototype's `Scan work card` affordance. Scanning is the preferred path for gloved hands (NFR-07), so it is built first and touch is the fallback, not the reverse.

## API Dependencies

`005-scanner-integration` stories 001–002 for classified batch identifiers.

## Test Expectations

- Scan `B-24187`, assert selection and transition to view 2
- Scan an unknown id, assert the refusal names the value
- Scan an ineligible batch, assert refusal matches the touch path exactly
- Assert the audit event records the input method

## Technical Notes

- Recording **how** the batch was selected (scan vs touch) is cheap and useful: if a wrong-batch incident occurs, the input method is the first question asked
- Scan and touch converge on **one selection operation**; divergent paths would let the two drift apart
- Batch identifiers arrive already classified from unit 005, so this story never parses a raw string

## Dependencies

### Requires
- 002-batch-eligibility, 005/002-scan-classification

### Enables
- 005-batch-context, 008 recipe load, 009 session start

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Scan while a batch is already active | Refused with the active batch named; **never silently switches** mid-batch |
| Scan of a damaged or partial label | Refused as unknown rather than fuzzy-matched |
| Rapid double scan of the same batch | Collapsed to one selection |
| Scanner unavailable | Touch fallback per 005/003 |

## Out of Scope

- Scan classification — unit 005
- Recipe loading — unit 008
