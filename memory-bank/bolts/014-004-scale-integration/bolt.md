---
id: 014-004-scale-integration
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: planned
stories:
  - 002-tare-and-retare
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["013-004-scale-integration"]
enables_bolts: ["028-008-recipe-and-materials"]
requires_units: []
blocks: false

wave: 2

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 014-004-scale-integration

## Overview

Net readings with the container's weight removed, re-tare audited as its own event, and confirmed records unaffected by a later re-tare.

**Unit**: `004-scale-integration` · **Wave 2** · 1 story

## Objective

Implement tare, re-tare and zero, recording both master and measured tare.

## Stories Included

- **`002-tare-and-retare`** — `004-scale-integration/stories/002-tare-and-retare.md`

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

- `013-004-scale-integration`

### Enables

- `028-008-recipe-and-materials`

## Expected Outcome

Net readings with the container's weight removed, re-tare audited as its own event, and confirmed records unaffected by a later re-tare.

## Test Expectations

Tare yielding net zero; mid-pour re-tare asserting both re-zero **and** the audit event; a test that a confirmed record is immutable to it; a device-rejection test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Recording master **and** measured tare is what makes a discrepancy diagnosable — one value alone cannot distinguish a wrong container from a drifting scale. Seed tares are material: 1.850 kg on a 24 kg target.
