---
id: 005-remaining-and-surplus
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-remaining-and-surplus

## User Story

**As a** dyehouse operator
**I want** to see how much is still to go while I pour, and how much I overshot if I go past
**So that** I can slow down near the target and know the size of the problem if I pass it

## Requirements

FR-17 · FR-22 (partial — the arithmetic only) · BR-P4

## Acceptance Criteria

- [ ] **Given** target `94.0 g` and a current value of `80.0 g`, **When** remaining is computed, **Then** it is `14.0 g`
- [ ] **Given** a current value **above** target, **When** remaining is computed, **Then** it is `0`, **clamped** — never negative
- [ ] **Given** a current value above the tolerance maximum, **When** surplus is computed, **Then** a surplus figure is returned using the convention fixed at Workbook Step 24
- [ ] **Given** any computation, **When** performed, **Then** it is exact decimal arithmetic

## UI/UX Impact

Feeds the `STILL TO WEIGH` cell in view 2's three-cell readout and the surplus panel's figure. The clamp is what stops the readout showing a negative "still to weigh" once the operator has overshot.

## API Dependencies

None. Pure function.

## Test Expectations

- Remaining at, below and above target for every seed component
- An explicit clamp test: value `96.4 g` against target `94.0 g` yields remaining `0`, not `−2.4`
- Surplus tests **written against both candidate conventions and marked pending** until Step 24 decides

## Technical Notes

- Clamping matches the prototype's `Math.max(0, target − now)` (line 747), which is behaviour and authoritative
- **Surplus is an open conflict, deliberately unresolved at Checkpoint 3.** The prototype computes `actual − target` (line 771); the brief §16 says *above the tolerance maximum*, i.e. `actual − (target + tol)`. For Yellow RGB at `96.4 g` these give **2.4 g** and **1.9 g**
- Implement surplus behind a single named function so the Step 24 decision changes one place
- Do not let the ambiguity block the story: remaining is unambiguous and is the part the operator uses while pouring

## Dependencies

### Requires
- 001-exact-decimal-quantity, 003-tolerance-zone-evaluation

### Enables
- 009 over-dose handling, 012 readout and surplus panel

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Current value is zero | Remaining equals the full target |
| Current value exactly target | Remaining `0`, surplus `0` under either convention |
| Current value inside tolerance but above target | Remaining `0`; surplus is zero or positive depending on the Step 24 convention — the case that distinguishes them |
| Negative current value | Remaining exceeds target; flagged to the caller rather than silently clamped |

## Out of Scope

- The compensation suggestion (A-08) — invented markup in the prototype, deferred to Step 24
- Deciding the surplus convention — Step 24
