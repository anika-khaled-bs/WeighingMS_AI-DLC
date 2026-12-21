---
id: 010-003-orgatex-integration
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: planned
stories:
  - 002-read-recipe-and-masters
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["009-003-orgatex-integration"]
enables_bolts: ["017-005-scanner-integration", "025-008-recipe-and-materials"]
requires_units: []
blocks: false

wave: 2

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 010-003-orgatex-integration

## Overview

Component lists with target, tolerance, unit and sequence, plus dyestuff masters cached for identity verification.

**Unit**: `003-orgatex-integration` · **Wave 2** · 1 story

## Objective

Fetch recipes and material masters with full decimal fidelity.

## Stories Included

- **`002-read-recipe-and-masters`** — `003-orgatex-integration/stories/002-read-recipe-and-masters.md`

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

- `009-003-orgatex-integration`

### Enables

- `017-005-scanner-integration`
- `025-008-recipe-and-materials`

## Expected Outcome

Component lists with target, tolerance, unit and sequence, plus dyestuff masters cached for identity verification.

## Test Expectations

All five seed components surviving fetch → store → read with exact decimals; a test that **tolerance is stored verbatim and not recomputed as a percentage of target**; an offline read with the dummy stopped.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Tolerance arrives as data and is stored as data. The seed tolerances are not a consistent fraction of target (0.48% versus 0.53%), so deriving them would corrupt the targets.
