---
id: 028-008-recipe-and-materials
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: planned
stories:
  - 005-apply-tare
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["027-008-recipe-and-materials", "014-004-scale-integration"]
enables_bolts: ["030-009-weighing-session"]
requires_units: []
blocks: false

wave: 3

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 028-008-recipe-and-materials

## Overview

Net readings with both master and measured tare recorded, a warning on material discrepancy, and the tare used fixed in the record.

**Unit**: `008-recipe-and-materials` · **Wave 3** · 1 story

## Objective

Apply container tare so the readout shows net weight.

## Stories Included

- **`005-apply-tare`** — `008-recipe-and-materials/stories/005-apply-tare.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [ ] **1. Domain Model** (required) → `ddd-01-domain-model.md`
- [ ] **2. Technical Design** (required) → `ddd-02-technical-design.md`
- [ ] **3. ADR Analysis** (optional — none anticipated) → `adr-{n}-{slug}.md`
- [ ] **4. Implement** (required) → source code
- [ ] **5. Test** (required) → tests + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `027-008-recipe-and-materials`
- `014-004-scale-integration`

### Enables

- `030-009-weighing-session`

## Expected Outcome

Net readings with both master and measured tare recorded, a warning on material discrepancy, and the tare used fixed in the record.

## Test Expectations

Readout confirmed as net; both tares on the record; a discrepancy warning; **a decimal test** — 25.850 kg gross minus 1.850 kg tare equals exactly 24.000 kg.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**A genuine brief/prototype conflict**: the brief specifies container tare; the prototype's readout never subtracts the `tare` field it carries. The brief governs (fixed at Checkpoint 2), so the prototype's arithmetic is not copied here.
