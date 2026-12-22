---
id: 006-quit-active-component
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 006-quit-active-component

## User Story

**As a** dyehouse operator
**I want** to abandon the component I am part-way through
**So that** I can deal with a spill, a wrong container or an interruption without recording a weighing that did not happen

## Requirements

FR-21 · DR-02 · NFR-13

## Acceptance Criteria

- [ ] **Given** an active, unconfirmed component, **When** the operator quits it, **Then** the in-progress reading is discarded and the component returns to **pending**
- [ ] **Given** a quit, **When** it occurs, **Then** **no `WEIGHING_RECORD` is written** — nothing was confirmed
- [ ] **Given** a quit, **When** it occurs, **Then** it is **audited** with the operator, component and time
- [ ] **Given** a quit, **When** it completes, **Then** per-component state resets: verification, lot, container and tare must be re-established
- [ ] **Given** previously confirmed components, **When** one is quit, **Then** they are unaffected (DR-02)
- [ ] **Given** a quit, **When** it occurs, **Then** the operator is returned to a defined state, not an ambiguous one

## UI/UX Impact

The `Quit` button in view 2's action row and its function key. **The prototype does not define quitting**: `btn-quit` and `btn-retare` are both bound to the same `reset()` (Finding 3.2), so the prototype cannot distinguish them. The semantics are defined here.

## API Dependencies

None external.

## Test Expectations

- Quit mid-pour; assert no record, component pending, state reset
- An audit event assertion
- A test that prior confirmations survive
- **A test distinguishing quit from re-tare** — re-tare keeps the component active, quit does not. The behaviour the prototype conflates
- A test that a confirmed component cannot be quit

## Technical Notes

- **Quit and re-tare differ in what they abandon.** Re-tare re-zeroes and keeps the component active, with its verification and container intact. Quit abandons the component entirely and requires re-establishing everything. Sharing a handler, as the prototype does, would be a real bug
- Quitting writes nothing because nothing was confirmed — that is precisely its value
- The audit event matters: frequent quits on one component is an operational signal worth having

## Dependencies

### Requires
- 005-component-progression, 010/001 audit append

### Enables
- 012 action row and function keys

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Quit a confirmed component | Refused — use a correction (story 004) |
| Quit with no active component | No-op, no error |
| Quit then immediately reselect | Permitted; full state re-establishment required |
| Quit while the scale is unavailable | Permitted — quitting must not depend on the device |
| Material physically in the container when quit | Station cannot know; flagged as a residual process risk, not assumed away |

## Out of Scope

- Re-tare — unit 004
- Abandoning a whole batch — not specified; **not invented here**
