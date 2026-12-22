---
id: 004-scale-selection-rule
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-scale-selection-rule

## User Story

**As a** dyehouse operator
**I want** the station to pick the right scale for each component by itself
**So that** I weigh 94 g of dyestuff on the precision scale and 24 kg of salt on the floor scale, without choosing and without being able to choose wrongly

## Requirements

FR-12 · D-04 · A-06 (resolved)

## Acceptance Criteria

- [ ] **Given** a target of `94.0 g` and scales of 3 kg and 32 kg capacity, **When** the rule runs, **Then** it selects the **3 kg precision** scale
- [ ] **Given** a target of `24.000 kg`, **When** the rule runs, **Then** it selects the **32 kg floor** scale
- [ ] **Given** a target that fits more than one scale, **When** the rule runs, **Then** it selects the **smallest scale that fits** — the finest available resolution (D-04)
- [ ] **Given** a target plus its container tare exceeding every scale's capacity, **When** the rule runs, **Then** it returns an explicit *no suitable scale* result, not a nearest guess
- [ ] **Given** a selection, **When** it is made, **Then** gross load — target **plus tare** — is what was tested against capacity, not target alone

## UI/UX Impact

Determines the scale badge text in view 2 (`3 kg precision` / `32 kg floor`). The visible switch when the operator reaches Sodium Sulphate is Workbook Step 21 evidence.

## API Dependencies

None in this unit — pure rule. The **capacity registry it consults lives in `004-scale-integration`**; the rule takes the registry as input so the kernel stays I/O-free.

## Test Expectations

- All five seed components asserted against their expected scale, matching the prototype's `scale` field
- A tare-aware case: `24.000 kg` target with `1.850 kg` tare = `25.850 kg` gross, still within 32 kg
- An over-capacity case returning the explicit failure
- A tie-break case where two scales fit, proving the smaller wins

## Technical Notes

- Gross load is the test: `target + tare <= capacity`. Tare is material — the D-03 container alone is 1.850 kg
- Capacity is **not** the progress bar's axis maximum. The seed `max` field is a display parameter (Finding 10.5); conflating them would break the band rendering for Yellow RGB
- The rule is deterministic and total — every input yields a defined result

## Dependencies

### Requires
- 001-exact-decimal-quantity

### Enables
- 004 scale session routing, 012 scale badge, 008 tare resolution

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Exactly at capacity | Fits — inclusive |
| Only scale that fits is out of calibration | Rule still selects it; **blocking is FR-14 in unit 004**, a separate concern |
| Two scales of identical capacity | Deterministic tie-break on a stable key, so repeated runs agree |
| Empty registry | Explicit *no suitable scale*, never a null dereference |

## Out of Scope

- Physically connecting to the chosen scale — unit 004
- Calibration state — unit 004, FR-14
