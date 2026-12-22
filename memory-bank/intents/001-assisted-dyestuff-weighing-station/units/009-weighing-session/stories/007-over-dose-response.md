---
id: 007-over-dose-response
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 007-over-dose-response

## User Story

**As a** dyehouse operator
**I want** a clear response when I pour past the tolerance limit
**So that** I know exactly what the station expects me to do next instead of guessing

## Requirements

**FR-22** · FR-18 · FR-20 · A-08 · BR-P6

## Acceptance Criteria

- [ ] **Given** the weight exceeds the tolerance maximum, **When** it does, **Then** the readout and bar enter the `over` state and confirmation is refused
- [ ] **Given** an over-dose, **When** displayed, **Then** the **surplus** is shown using the convention fixed at Step 24
- [ ] **Given** an over-dose, **When** it occurs, **Then** the station presents the **defined response** *(see the open item below)*
- [ ] **Given** an over-dose, **When** it occurs, **Then** it is audited whether or not it is subsequently overridden
- [ ] **Given** the operator removes material and returns within tolerance, **When** they do, **Then** confirmation becomes available again

## UI/UX Impact

The surplus panel in view 2. **The prototype's panel is static markup with hard-coded numbers that never recalculate** (Finding 10.4) — it is a mock-up, not behaviour. Its content must be driven by the server's response, and reproducing its numbers would violate Rule 5.

## API Dependencies

`001-weighing-kernel` stories 003 and 005.

## Test Expectations

- Over-dose at `94.6 g` against `94.0 ± 0.5`; assert the `over` state and refused confirmation
- A surplus test, **written against both conventions and marked pending** until Step 24
- A recovery test: remove material, confirmation re-enables
- An audit test on the over-dose event
- Evidence: `STEP-24-overshoot-ui.png`, `STEP-24-overshoot-test.png`, `STEP-24-overshoot-decision.md`

## Technical Notes

> **OPEN ITEM — due at Workbook Step 24, deliberately carried through Checkpoints 2 and 3.**
>
> **Two unresolved questions:**
>
> **1. Surplus arithmetic.** The prototype computes `actual − target` (line 771). The brief §16 says *above the tolerance maximum*, i.e. `actual − (target + tol)`. For Yellow RGB at `96.4 g`: **2.4 g** versus **1.9 g**. Both are defensible; they are different numbers on the operator's screen.
>
> **2. Compensation (A-08).** The prototype shows a compensation table suggesting rescaled quantities for the remaining components. Its two rows fit a flat **+2.6%** rescale (`24.000 × 1.026 = 24.624`; `9.600 × 1.026 = 9.850`) — but that shape is **inferred from two literals** in static markup that never recalculates. It is not a specified rule. Whether the station should suggest compensation at all is a **process decision for FCI**, with real consequences: rescaling the rest of a recipe to match an overshoot changes the shade.
>
> FR-22 was left deliberately unspecified at Checkpoint 2 for exactly this reason. **Do not infer the rule from the mock-up.**

- Build the surplus calculation behind one named function so the Step 24 decision is a one-line change
- Auditing the over-dose regardless of outcome is what makes overshoot frequency analysable

## Dependencies

### Requires
- 001/005-remaining-and-surplus, 003-confirm-within-tolerance
- **A human decision at Step 24**

### Enables
- 008-supervisor-override, 012 surplus panel

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Weight exactly at `target + tol` | **Not** an over-dose — the boundary is inclusive |
| Over-dose then recovery within tolerance | Confirmation re-enabled; the over-dose stays audited |
| Over-dose on the final component | Same handling; completion still awaits a valid confirmation |
| Massive over-dose (double target) | Same path; no special case |
| Over-dose on a component with zero tolerance | Any excess is over; the rule degenerates cleanly |

## Out of Scope

- Choosing the surplus convention or the compensation policy — Step 24
- Reweighing or disposal procedure — a floor process, not software
