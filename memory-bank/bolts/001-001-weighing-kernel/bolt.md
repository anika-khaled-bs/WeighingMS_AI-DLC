---
id: 001-001-weighing-kernel
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-exact-decimal-quantity
  - 002-unit-and-precision
created: '2026-12-21T10:30:00Z'
started: '2026-12-21T16:37:35Z'
completed: '2026-12-22T05:33:48Z'
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-21T16:46:00Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-21T16:52:00Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-21T17:02:00Z'
    artifact: adr-1-quantity-brand-by-wrapper.md, adr-2-scoped-decimal-configuration.md
  - name: implement
    completed: '2026-12-21T17:18:00Z'
    artifact: packages/shared/src/
  - name: test
    completed: '2026-12-21T17:35:00Z'
    artifact: ddd-03-test-report.md
requires_bolts: []
enables_bolts:
  - 002-001-weighing-kernel
  - 009-003-orgatex-integration
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 0
  testing_scope: 1
---

# Bolt: 001-001-weighing-kernel

## Overview

A `Quantity` type no float can impersonate, `g`/`kg` conversion that round-trips exactly, and formatting at 1 dp for grams and 3 dp for kilograms.

**Unit**: `001-weighing-kernel` · **Wave 1** · 2 stories

## Objective

Establish the `Quantity` value type that every weight in the product passes through, with per-unit precision and exact conversion.

## Stories Included

- **`001-exact-decimal-quantity`** — `001-weighing-kernel/stories/001-exact-decimal-quantity.md`
- **`002-unit-and-precision`** — `001-weighing-kernel/stories/002-unit-and-precision.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** (required) → `ddd-01-domain-model.md` — *approved at Checkpoint 5, 2026-12-21T16:46:00Z*
- ✅ **2. Technical Design** (required) → `ddd-02-technical-design.md` — *approved 2026-12-21T16:52:00Z*
- ✅ **3. ADR Analysis** → `adr-1-quantity-brand-by-wrapper.md`, `adr-2-scoped-decimal-configuration.md` — *approved 2026-12-21T17:02:00Z*
- ✅ **4. Implement** (required) → `packages/shared/src/` — *2026-12-21T17:18:00Z*
- ✅ **5. Test** (required) → `quantity.test.ts` (72 passing) + `ddd-03-test-report.md` — *2026-12-21T17:35:00Z*

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

Decimal representation — `decimal.js` behind a branded type, `TEXT` persistence, and the ESLint rule that enforces it

## Dependencies

### Requires

- *None* — executable immediately

### Enables

- `002-001-weighing-kernel`
- `009-003-orgatex-integration`

## Expected Outcome

A `Quantity` type no float can impersonate, `g`/`kg` conversion that round-trips exactly, and formatting at 1 dp for grams and 3 dp for kilograms.

## Test Expectations

Float traps (`0.1 + 0.2`), `24` kg rendering as `24.000`, order-independent summation to `35.3221 kg`, and a lint test proving the no-float rule actually fires.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**The first bolt deliberately.** NFR-16 is the dominant constraint and every later bolt inherits this type. Getting it wrong here is not recoverable cheaply — it would mean revisiting every quantity in the product.
