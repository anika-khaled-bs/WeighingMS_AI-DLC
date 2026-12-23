---
id: 027-008-recipe-and-materials
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 003-capture-lot
  - 004-identify-container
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
  - 026-008-recipe-and-materials
enables_bolts:
  - 028-008-recipe-and-materials
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 027-008-recipe-and-materials

## Overview

Lot and container recorded against the component, unknown values rejected, container conflicts reported, and manual entry audited.

**Unit**: `008-recipe-and-materials` · **Wave 3** · 2 stories

## Objective

Capture the dyestuff lot and identify the container.

## Stories Included

- **`003-capture-lot`** — `008-recipe-and-materials/stories/003-capture-lot.md`
- **`004-identify-container`** — `008-recipe-and-materials/stories/004-identify-container.md`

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

- `026-008-recipe-and-materials`

### Enables

- `028-008-recipe-and-materials`

## Expected Outcome

Lot and container recorded against the component, unknown values rejected, container conflicts reported, and manual entry audited.

## Test Expectations

**A test that confirmation is refused with no lot** — the requirement that makes traceability real. Plus a recall test finding every batch a lot entered; container master tares asserted (214 g, 1.850 kg); a conflict test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Lot capture **is** the traceability requirement: without it the station records that *something called Yellow RGB* was used, which does not support a recall. Container tare is material — 1.850 kg is 7.7% of a 24 kg target.
