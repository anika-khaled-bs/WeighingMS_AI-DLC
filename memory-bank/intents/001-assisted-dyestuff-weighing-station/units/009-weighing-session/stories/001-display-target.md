---
id: 001-display-target
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-display-target

## User Story

**As a** dyehouse operator
**I want** the target quantity for the active component shown next to the live weight
**So that** I know what I am aiming for without looking it up on paper

## Requirements

FR-16 · FR-13 · NFR-08

## Acceptance Criteria

- [ ] **Given** an active component, **When** view 2 is shown, **Then** the target is displayed in the component's own unit at its own precision
- [ ] **Given** a target, **When** displayed, **Then** the tolerance is shown with it (`94.0 g ± 0.5`) — a target without its tolerance is not actionable
- [ ] **Given** a target, **When** read at 1.5 m, **Then** it is legible (NFR-08)
- [ ] **Given** the active component changes, **When** it does, **Then** the target updates immediately and unambiguously

## UI/UX Impact

The `TARGET` cell of view 2's three-cell readout, alongside the live value and still-to-weigh. These three figures are the operator's entire working set while pouring.

## API Dependencies

`008-recipe-and-materials` story 001. Part of the `WeighView` projection.

## Test Expectations

- Target asserted for all five seed components with exact formatting
- Tolerance shown alongside
- A component-switch test asserting the target changes
- Legibility checked at Step 28

## Technical Notes

- Formatting comes from the kernel (001/002); this story does not format independently or the two will diverge
- Target and tolerance travel together through the projection, because every operator decision uses both

## Dependencies

### Requires
- 008/001-load-recipe

### Enables
- 003-confirm-within-tolerance, 012 readout

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| No active component | Cell shows an explicit empty state, not a stale target |
| Target changes upstream mid-batch | Refused (008/001); the displayed target cannot shift under the operator |
| Very large target | Formatted without overflowing the cell |

## Out of Scope

- Still-to-weigh — story 002
