---
id: 002-display-still-to-weigh
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-display-still-to-weigh

## User Story

**As a** dyehouse operator
**I want** to see how much is still to go as I pour
**So that** I can slow down as I approach the target instead of overshooting it

## Requirements

FR-17 · NFR-01 · BR-P4

## Acceptance Criteria

- [ ] **Given** a live weight below target, **When** displayed, **Then** still-to-weigh shows the exact difference
- [ ] **Given** a live weight at or above target, **When** displayed, **Then** still-to-weigh shows **zero, clamped** — never a negative figure
- [ ] **Given** the live stream, **When** it updates, **Then** still-to-weigh updates with it inside the same ≤200 ms budget (NFR-01)
- [ ] **Given** the figure, **When** displayed, **Then** it uses the component's unit and precision

## UI/UX Impact

The `STILL TO WEIGH` cell. This is the number operators actually act on — the live weight tells them where they are, this tells them what to do. It is what makes the pour controllable.

## API Dependencies

`004-scale-integration` story 001 (stream), `001-weighing-kernel` story 005 (arithmetic).

## Test Expectations

- Values below, at and above target for every seed component
- **A clamp test**: 96.4 g against a 94.0 g target shows `0`, not `−2.4`
- A latency test confirming it stays inside the NFR-01 budget together with the live value
- Formatting asserted per unit

## Technical Notes

- Clamping matches the prototype's `Math.max(0, target − now)` (line 747) — behaviour, therefore authoritative
- Computed server-side and delivered in the projection, so the browser performs no weighing arithmetic (boundary B5)
- Once past target, the operator needs **surplus** instead (story 007), not a negative remaining

## Dependencies

### Requires
- 001/005-remaining-and-surplus, 004/001-live-weight-stream

### Enables
- 012 readout

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Weight exactly at target | Shows zero |
| Weight oscillating around target | Tracks the stream; no hysteresis that would lag the operator |
| Scale unavailable | Shows unavailable, **not a stale remaining** |
| Negative weight | Remaining exceeds target and the anomaly is flagged |

## Out of Scope

- Surplus — story 007
