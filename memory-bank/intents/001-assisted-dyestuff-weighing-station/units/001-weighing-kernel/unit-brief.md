---
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Weighing Kernel

## Purpose

Own every quantity and every tolerance decision in the product, as pure functions with no I/O. This is where
**NFR-16** (fixed-point decimal, floating point prohibited) is made true once so that no other unit has to
think about it.

## Scope

### In Scope

- The branded `Quantity` type and its construction/parsing guards
- Unit conversion between `g` and `kg`, and per-unit display precision (3 dp kg, 1 dp g — BR-P6)
- Tolerance evaluation into zones: `under` / `near` / `ok` / `over` (FR-18, BR-P1)
- Scale-selection rule — smallest scale whose capacity covers the target (D-04, FR-12)
- Remaining-quantity arithmetic, clamped at zero (BR-P7)
- Surplus arithmetic, once Step 24 settles which definition applies
- The ESLint `no-restricted-syntax` rule forbidding float operators on quantities

### Out of Scope

- Any HTTP, persistence, logging or device access
- Scale capacity *data* — supplied by `004-scale-integration`; this unit holds only the rule
- Tolerance *values* — supplied by `008-recipe-and-materials`; this unit holds only the comparison
- Deciding what to *do* about an over-dose — that is `009-weighing-session`

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-12 | Select the scale automatically (rule only; capacity registry in 004) | Must |
| FR-13 | Unit and precision per component | Must |
| FR-18 | Evaluate tolerance into zones | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `Quantity` | Branded decimal. The only legal representation of a weight anywhere in the product | value (`Decimal`), unit (`g` \| `kg`) |
| `ToleranceSpec` | The band for one component | target, tolerance, kind (`ABSOLUTE` \| `PERCENT` \| `BANDED`) |
| `ToleranceResult` | Typed domain outcome, not an exception | zone, min, max, deviation |
| `ScaleCapability` | Input to the selection rule | capacity, resolution, class |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `parseQuantity` | Decimal string → `Quantity`; rejects JSON numbers | string, unit | `Quantity` |
| `convert` | g ⇄ kg without precision loss | `Quantity`, target unit | `Quantity` |
| `format` | Display string at the unit's precision | `Quantity` | string |
| `evaluateTolerance` | Zone classification | actual, `ToleranceSpec` | `ToleranceResult` |
| `selectScale` | Smallest capacity that covers the target | target, `ScaleCapability[]` | scale id, or refusal reason |
| `remaining` | `max(0, target − actual)` | target, actual | `Quantity` |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **5** |
| Must | 5 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-exact-decimal-quantity** — every weight the station handles to be the exact number the scale reported — *Must* — ✅ GENERATED
- [ ] **002-unit-and-precision** — each component shown in its own unit at its own precision — *Must* — ✅ GENERATED
- [ ] **003-tolerance-zone-evaluation** — the station to judge whether the current weight is acceptable — *Must* — ✅ GENERATED
- [ ] **004-scale-selection-rule** — the station to pick the right scale for each component by itself — *Must* — ✅ GENERATED
- [ ] **005-remaining-and-surplus** — to see how much is still to go while I pour, and how much I overshot if I go past — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

*None.* Deliberate — this unit must be provable before any consumer exists.

### Depended By

| Unit | Reason |
|------|--------|
| 003 orgatex-integration | Parses quantities off the wire |
| 004 scale-integration | Parses stream values; supplies capacity data back |
| 007 batch-management | Quantity totals |
| 008 recipe-and-materials | Target and tolerance representation |
| 009 weighing-session | Tolerance evaluation, remaining, surplus |
| 012 station-ui | Formatting and band geometry |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| `decimal.js` | Fixed-point arithmetic | Low — mature, no alternative considered acceptable under NFR-16 |

---

## Technical Context

### Suggested Technology

TypeScript strict, `decimal.js`, published as `packages/shared`. No runtime dependencies beyond
`decimal.js`.

### Integration Points

None. Pure library consumed by import.

### Data Storage

None.

---

## Constraints

- **NFR-16** — no `number` arithmetic on any quantity. Enforced by the branded type, the lint rule, and
  review.
- The tolerance band is **inclusive at both ends**: `target − tol ≤ actual ≤ target + tol` (BR-P1, verified
  against prototype lines 731–732).
- The `near` zone (`actual ≥ target × 0.9`) is **presentation-only** — it must not affect gating
  (Finding 4.2). It has no business source and is carried as a visual cue.
- Surplus arithmetic is **blocked** pending the Step 24 decision. Build the zone logic now; leave surplus
  behind a single function with a recorded TODO referencing the open item.

---

## Success Criteria

### Functional

- [ ] All five Workbook Step 22 cases pass exactly: 93.4 refuse · 93.5 confirm · 94.0 confirm · 94.5 confirm
      · 94.6 refuse (target 94.0 g, ±0.5 g)
- [ ] `selectScale` chooses the 3 kg precision scale for all three dye components and the 32 kg floor scale
      for both auxiliaries, given the seed recipe
- [ ] g ⇄ kg conversion is exact for every seed value
- [ ] `remaining` never returns a negative quantity

### Non-Functional

- [ ] No `number`-typed quantity exists anywhere in the public API
- [ ] The lint rule fires on a deliberate float-comparison fixture

### Quality

- [ ] **100% coverage** on `tolerance.ts` and `quantity.ts` (`coding-standards.md`)
- [ ] Boundaries written as **explicit cases**, never sampled ranges
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-001-1 | DDD | Model + design the `Quantity` type and unit conversion; ADR on decimal representation |
| bolt-001-2 | DDD | Tolerance evaluation and zone model, with the Step 22 cases as the test contract |
| bolt-001-3 | DDD | Scale-selection rule (D-04) and remaining arithmetic |

---

## Notes

This unit is small in surface and large in consequence. If it is wrong, every demonstrable behaviour in the
product is wrong in a way that looks correct at a glance — 93.5 g would confirm or refuse depending on
floating-point representation, and the bug would be invisible until the exact boundary is tested.

Build it first, prove it first, and let nothing else start until the Step 22 cases are green.
