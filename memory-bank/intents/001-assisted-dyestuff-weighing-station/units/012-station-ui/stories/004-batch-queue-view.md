---
id: 004-batch-queue-view
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-batch-queue-view

## User Story

**As a** dyehouse operator
**I want** view 1 to show the batch queue and let me start a job
**So that** I can begin work by scanning a card or touching a row

## Requirements

FR-01 · FR-02 · FR-03 · NFR-07

## Acceptance Criteria

- [ ] **Given** the queue API, **When** view 1 renders, **Then** every row comes **over HTTP** — **no batch is hard-coded** (Rule 5)
- [ ] **Given** the scan prompt, **When** a work card is scanned, **Then** the batch is selected
- [ ] **Given** an eligible row, **When** touched, **Then** the batch is selected
- [ ] **Given** an ineligible row, **When** touched, **Then** the server's refusal reason is displayed
- [ ] **Given** `QUEUED` batches, **When** rendered, **Then** they are **visible but visibly non-selectable before being touched**
- [ ] **Given** any row, **When** measured, **Then** its touch target is ≥15 mm

## UI/UX Impact

View 1 in full. **In the prototype the queue is unwired markup — no row has a click handler** (Finding 2.1), so all interaction is new. The visual treatment of rows and status chips is reused.

## API Dependencies

`007-batch-management` stories 001–004. Evidence: **`STEP-19-network.png`** showing the data arriving over HTTP — the grader's Rule 5 check.

## Test Expectations

- Render from a live API with **zero hard-coded rows**, verified in the network tab
- Scan selection and touch selection, asserting **identical** resulting state
- Refusal display for a `QUEUED` batch
- A measured touch-target test
- Playwright coverage of the full selection path

## Technical Notes

- Eligibility and refusal reasons are **rendered, never computed** here (boundary B5). The UI displays the server's answer
- Non-selectable rows must look non-selectable **before** being touched — discovering it by touching is a poor interaction at a machine
- Refusal reasons arrive as typed values and are translated at the UI (NFR-11)

## Dependencies

### Requires
- 007/001, 007/002, 007/003, 007/004; 001-station-shell

### Enables
- 005-component-rail and the whole weighing flow

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Queue refreshes while displayed | Updates in place; **rows must not reorder under a finger** |
| Empty queue | Explicit empty state |
| Long queue | Scrolls with target sizes preserved |
| API unreachable | Cached queue shown **with its age**, not a blank screen |

## Out of Scope

- Eligibility rules — unit 007
