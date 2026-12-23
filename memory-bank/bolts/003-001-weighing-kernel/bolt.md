---
id: 003-001-weighing-kernel
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 004-scale-selection-rule
  - 005-remaining-and-surplus
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T07:51:11Z'
completed: '2026-12-22T07:53:29Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T07:53:29Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T07:53:29Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T07:53:29Z'
    artifact: none - surplus convention carried as a blocked human decision, not an ADR
  - name: implement
    completed: '2026-12-22T07:53:29Z'
    artifact: packages/shared/src/weighing-math.ts
  - name: test
    completed: '2026-12-22T07:53:29Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 002-001-weighing-kernel
enables_bolts:
  - 015-004-scale-integration
  - 029-009-weighing-session
  - 032-009-weighing-session
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 003-001-weighing-kernel

## Overview

A deterministic, total selection rule taking a capacity registry as input, plus clamped remaining and a single named surplus function.

**Unit**: `001-weighing-kernel` · **Wave 1** · 2 stories

## Objective

Complete the kernel with scale selection (D-04, smallest scale that fits) and the remaining/surplus arithmetic.

## Stories Included

- **`004-scale-selection-rule`** — `001-weighing-kernel/stories/004-scale-selection-rule.md`
- **`005-remaining-and-surplus`** — `001-weighing-kernel/stories/005-remaining-and-surplus.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → **skipped**: the surplus convention is a blocked human decision (Step 24), not an architectural one
- ✅ **4. Implement** → `packages/shared/src/weighing-math.ts`
- ✅ **5. Test** → 134 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `002-001-weighing-kernel`

### Enables

- `015-004-scale-integration`
- `029-009-weighing-session`
- `032-009-weighing-session`

## Expected Outcome

A deterministic, total selection rule taking a capacity registry as input, plus clamped remaining and a single named surplus function.

## Test Expectations

All five seed components asserted to their expected scale; a tare-aware gross-load case; the remaining clamp at 96.4 g against a 94.0 g target yielding 0; **surplus tests written against both candidate conventions and marked pending**.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Surplus is an **open conflict** — prototype `actual − target` versus brief §16 `actual − (target + tol)`. Implement it behind one named function so the Step 24 decision is a one-line change. Remaining is unambiguous and ships now.
