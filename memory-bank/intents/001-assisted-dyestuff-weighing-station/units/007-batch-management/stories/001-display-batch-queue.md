---
id: 001-display-batch-queue
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-display-batch-queue

## User Story

**As a** dyehouse operator
**I want** to see the batches waiting for me with their current status
**So that** I know what work exists and which of it I can start right now

## Requirements

FR-01 · D-06 · DR-03

## Acceptance Criteria

- [ ] **Given** a fetched queue, **When** view 1 is shown, **Then** each batch displays id, order, machine, shade and status
- [ ] **Given** batches in various statuses, **When** listed, **Then** **`QUEUED` batches are visible but not selectable** — the operator sees work coming without being able to start it early
- [ ] **Given** the queue, **When** rendered, **Then** selectable and non-selectable rows are **visually distinguishable before being touched**
- [ ] **Given** cached data, **When** displayed, **Then** its age is available to the operator (DR-03)
- [ ] **Given** an empty queue, **When** displayed, **Then** an explicit empty state appears, not a blank panel

## UI/UX Impact

View 1 is the station's front door. In the prototype the queue is **unwired markup — no row has a click handler** (Finding 2.1), so selection behaviour is built from requirements, not copied. Row content and status chips reuse the prototype's styling.

## API Dependencies

`003-orgatex-integration` story 001 (queue read). Exposes a `QueueView` projection to `012-station-ui`.

## Test Expectations

- Queue rendered from API data with **zero hard-coded rows** (Rule 5) — verified with the browser network tab as `STEP-19-network.png`
- A mixed-status test asserting `QUEUED` rows render as visible-but-refused
- An empty-queue test
- A staleness test showing cache age

## Technical Notes

- Showing `QUEUED` rather than hiding it is a deliberate choice: hiding work makes the station look idle when it is not, and operators then go looking for the list elsewhere
- Status drives eligibility (story 002); it is not decoration
- The projection carries eligibility **and its reason**, so the UI never re-derives the rule (boundary B5)

## Dependencies

### Requires
- 003/001-read-batch-queue

### Enables
- 002-batch-eligibility, 003-select-batch-by-scan, 004-select-batch-by-touch

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Queue refreshes while displayed | Updates in place; **selection is not lost mid-interaction** |
| Batch disappears from a refresh | Removed, unless active — then reported explicitly |
| Very long queue | Scrollable with gloved-size targets preserved |
| Unknown status value | Rendered as not-selectable with the raw value shown, never coerced |

## Out of Scope

- Selection — stories 003 and 004
- Recipe content — unit 008
