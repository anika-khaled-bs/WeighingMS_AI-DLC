---
id: 003-tolerance-zone-evaluation
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-tolerance-zone-evaluation

## User Story

**As a** dyehouse operator
**I want** the station to judge whether the current weight is acceptable
**So that** I know when to stop pouring without reading numbers and doing the arithmetic myself

## Requirements

FR-18 · FR-20 (consumes this) · BR-P2

## Acceptance Criteria

- [ ] **Given** target `94.0 g` and tolerance `±0.5 g`, **When** the value is `94.5`, **Then** the zone is **`ok`** — the upper bound is **inclusive**
- [ ] **Given** the same component, **When** the value is `93.5`, **Then** the zone is **`ok`** — the lower bound is **inclusive**
- [ ] **Given** the same component, **When** the value is `94.6`, **Then** the zone is **`over`**
- [ ] **Given** the same component, **When** the value is `93.4`, **Then** the zone is **`near`** — it is below tolerance but at or above 90% of target
- [ ] **Given** the same component, **When** the value is `80.0`, **Then** the zone is **`under`**
- [ ] **Given** any value, **When** the zone is computed, **Then** the comparison is decimal throughout, with no float conversion at the boundary

## UI/UX Impact

Drives the colour of the readout, the progress bar fill and the status line. The `near` zone is a **colour cue only** and must never gate a control (Finding 4.2) — only `ok` enables confirmation, and that decision is made server-side.

## API Dependencies

None. Pure function. Exposed to the UI only as a computed field on the weigh projection, never recomputed in the browser.

## Test Expectations

- **The Workbook Step 22 boundary set is the test contract**: `93.4 / 93.5 / 94.0 / 94.5 / 94.6` → `near / ok / ok / ok / over`
- The same five-point sweep applied to all five seed components, including `24.000 kg ± 0.120`
- An explicit test that `target + tol` exactly is `ok` and not `over` — the off-by-one that a naive `>=` would introduce
- A test that the `near` threshold is `target × 0.9` inclusive

## Technical Notes

- Four zones, matching the prototype's `zone()` (lines 729–735), which is **behaviour** and therefore authoritative:
  `over` if `v > target + tol`; else `ok` if `v >= target − tol`; else `near` if `v >= target × 0.9`; else `under`
- Order of evaluation matters — `over` is tested first
- `near` has **no source in the brief**. Carried as presentation-only, recorded as a known gap at Checkpoint 2
- Tolerance is **data on the component**, not a derived percentage. The seed values are not a consistent fraction of target

## Dependencies

### Requires
- 001-exact-decimal-quantity, 002-unit-and-precision

### Enables
- 009 confirmation gating, 012 zone rendering, 011 recorded verdict

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Tolerance of zero | Only an exact match is `ok`; no special-casing |
| Value is exactly `target × 0.9` | `near`, inclusive |
| Negative value | `under`; no crash |
| Value far above target (double) | `over`; no clamping |
| Tolerance wider than 10% of target, making `near` unreachable | Acceptable — zones may legitimately collapse |

## Out of Scope

- What *happens* on `over` — that is FR-22, deliberately unspecified and due at Workbook Step 24
- Supervisor override — unit 009
