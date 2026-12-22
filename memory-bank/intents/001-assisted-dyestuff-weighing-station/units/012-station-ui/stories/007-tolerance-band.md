---
id: 007-tolerance-band
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 007-tolerance-band

## User Story

**As a** dyehouse operator
**I want** the acceptable range drawn on the progress bar
**So that** I can judge how close I am without reading numbers while pouring

## Requirements

**FR-19** · FR-18 · NFR-08

## Acceptance Criteria

- [ ] **Given** an active component, **When** the bar renders, **Then** the tolerance band and the target line are both visible
- [ ] **Given** **Yellow RGB at `94.0 g ± 0.5`**, **When** the bar renders, **Then** the band is **clearly visible** — not a hairline
- [ ] **Given** the bar, **When** scaled, **Then** it uses the component's **own axis maximum**, not scale capacity
- [ ] **Given** a live value, **When** it moves, **Then** the fill tracks it and changes colour with the server's zone
- [ ] **Given** a value beyond the axis maximum, **When** rendered, **Then** the bar handles it without breaking layout
- [ ] **Given** all five seed components, **When** each renders, **Then** the band is visible for **every** one

## UI/UX Impact

The progress bar in view 2 — the element that makes the station glanceable rather than readable. This is where the axis-versus-capacity distinction becomes visible or invisible.

## API Dependencies

`009-weighing-session` `WeighView` — band bounds and axis maximum arrive as data.

## Test Expectations

- **A band-visibility test for all five components, Yellow RGB being the decisive one**
- An axis test asserting the per-component maximum is used, not capacity
- Colour transition tests at the Step 22 boundaries
- An over-axis rendering test
- Visual comparison at Step 28; evidence `STEP-22-tolerance-ui.png`

## Technical Notes

- **The axis maximum is a presentation parameter derived per component, not scale capacity** (Finding 10.5). This is the single most consequential detail in the story: with a 3 kg capacity axis, Yellow RGB's ±0.5 g band spans **0.03% of the bar** and disappears entirely. The prototype's per-component `max` field is exactly this axis parameter, which is why it must not be confused with the capacity in unit 004's registry
- Band bounds come from the server with the zone, so the drawn band and the enforced gate can never disagree
- The bar is geometry over supplied numbers — it computes no tolerance of its own

## Dependencies

### Requires
- 006-weigh-readout, 009/001-display-target

### Enables
- The Step 22 tolerance demonstration

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Tolerance of zero | Band degenerates to the target line; still visible |
| Tolerance very wide relative to target | Band dominates the bar; acceptable and correct |
| Value far beyond the axis | Clamped visually with an explicit over-axis indicator |
| Value at exactly a band edge | Rendered inside the band — the boundary is inclusive |
| Narrow panel | Band stays visible; it is never the first thing dropped responsively |

## Out of Scope

- Zone computation — unit 001
