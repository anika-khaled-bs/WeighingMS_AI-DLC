---
id: 002-unit-and-precision
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-unit-and-precision

## User Story

**As a** dyehouse operator
**I want** each component shown in its own unit at its own precision
**So that** I read `94.0 g` for a dyestuff and `24.000 kg` for a salt, and never have to convert in my head at the scale

## Requirements

FR-13 · NFR-16

## Acceptance Criteria

- [ ] **Given** a component measured in `g`, **When** any quantity for it is displayed, **Then** it shows **1 decimal place** (`1241.5 g`)
- [ ] **Given** a component measured in `kg`, **When** any quantity for it is displayed, **Then** it shows **3 decimal places** (`24.000 kg`)
- [ ] **Given** a value of `24` kg, **When** formatted, **Then** it renders `24.000`, not `24` — trailing zeros are significant to the operator
- [ ] **Given** a conversion between `g` and `kg`, **When** performed, **Then** it is exact in both directions and round-trips without loss

## UI/UX Impact

Governs every numeric string in all three views: the live readout, target and remaining cells, the component rail, the completion summary and the ticket. Precision is a property of the component's unit, not of the widget — the same formatter serves all of them.

## API Dependencies

None. Pure function.

## Test Expectations

- Table test over all five seed components, asserting the exact rendered string for target, actual and remaining
- Round-trip conversion tests `g` → `kg` → `g` at each seed value
- Assertion that `24` kg formats as `24.000`, catching the naive `toString()` mistake

## Technical Notes

- Precision derives from the unit: `kg` = 3 dp, `g` = 1 dp, matching the prototype's `dp()` (line 741)
- Formatting is the **only** place rounding is permitted. Stored and computed values keep full precision
- The prototype's `dp()` is behaviour, not markup — it is honoured, unlike its invented data

## Dependencies

### Requires
- 001-exact-decimal-quantity

### Enables
- 003-tolerance-zone-evaluation, and all display stories in 012-station-ui

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| A `g` value with 3 decimals from the scale | Displayed at 1 dp; the full value is what gets recorded |
| Rounding exactly at `.05` | Explicit rounding mode, fixed in an ADR; no reliance on the default |
| A future third unit (e.g. `L`) | Precision table is data, so adding a unit is not a code change |
| Display rounding pushing a value across a tolerance boundary | Zone is evaluated on the **unrounded** value — display never decides a verdict |

## Out of Scope

- Locale-specific decimal separators — deferred with NFR-11; English build uses `.`
