---
id: 026-008-recipe-and-materials
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 002-verify-dyestuff-identity
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T10:28:44Z'
completed: '2026-12-22T10:28:44Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T10:28:44Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T10:28:44Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T10:28:44Z'
    artifact: none
  - name: implement
    completed: '2026-12-22T10:28:44Z'
    artifact: packages/api/src/batch/, packages/api/src/materials/
  - name: test
    completed: '2026-12-22T10:28:44Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 025-008-recipe-and-materials
  - 017-005-scanner-integration
enables_bolts:
  - 027-008-recipe-and-materials
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 026-008-recipe-and-materials

## Overview

Weighing enabled only after the correct material is scanned, with failures naming both expected and scanned material, and audited.

**Unit**: `008-recipe-and-materials` · **Wave 3** · 1 story

## Objective

Gate weighing behind dyestuff identity verification.

## Stories Included

- **`002-verify-dyestuff-identity`** — `008-recipe-and-materials/stories/002-verify-dyestuff-identity.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → none
- ✅ **4. Implement** → `packages/api/src/batch/`, `materials/`
- ✅ **5. Test** → 214 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `025-008-recipe-and-materials`
- `017-005-scanner-integration`

### Enables

- `027-008-recipe-and-materials`

## Expected Outcome

Weighing enabled only after the correct material is scanned, with failures naming both expected and scanned material, and audited.

## Test Expectations

**The id/code regression test is the highest-value test in the unit**: scanning `DYE-1180` while `DYE-4471-Y` is active must fail, where prefix matching would wrongly pass. Plus correct-scan enablement and a failed-verification audit test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

FR-07 is a **precondition, not a warning** — a dismissible warning is not verification. The seed data's id/code mismatch makes the keying error concrete and cheap to catch.
