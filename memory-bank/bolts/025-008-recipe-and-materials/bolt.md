---
id: 025-008-recipe-and-materials
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-load-recipe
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
    artifact: adr-6-tolerance-is-absolute-data.md
  - name: implement
    completed: '2026-12-22T10:28:44Z'
    artifact: packages/api/src/batch/, packages/api/src/materials/
  - name: test
    completed: '2026-12-22T10:28:44Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 010-003-orgatex-integration
  - 024-007-batch-management
enables_bolts:
  - 026-008-recipe-and-materials
  - 029-009-weighing-session
  - 042-012-station-ui
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 025-008-recipe-and-materials

## Overview

A `ComponentRailView` with name, code, colour, target, tolerance, unit and sequence, available offline from cache.

**Unit**: `008-recipe-and-materials` · **Wave 3** · 1 story

## Objective

Model recipe and component, and load the component list in MES sequence with exact precision.

## Stories Included

- **`001-load-recipe`** — `008-recipe-and-materials/stories/001-load-recipe.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → adr-6-tolerance-is-absolute-data.md
- ✅ **4. Implement** → `packages/api/src/batch/`, `materials/`
- ✅ **5. Test** → 214 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

Tolerance representation — ABSOLUTE, PERCENT or BANDED, and why the seed data rules one of them out

## Dependencies

### Requires

- `010-003-orgatex-integration`
- `024-007-batch-management`

### Enables

- `026-008-recipe-and-materials`
- `029-009-weighing-session`
- `042-012-station-ui`

## Expected Outcome

A `ComponentRailView` with name, code, colour, target, tolerance, unit and sequence, available offline from cache.

## Test Expectations

All five seed components with exact targets and tolerances; a sequence test asserting MES order; **a measured NFR-02 test** — selection to recipe displayed within 3 s; invalid-recipe tests for no components, missing tolerance and duplicate sequence.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Sequence is authoritative, not a display preference — dyestuffs before auxiliaries is a process requirement. Colours come from master data, so hard-coding them would be a Rule 5 violation hiding as styling.
