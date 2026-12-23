---
id: 023-007-batch-management
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 003-select-batch-by-scan
  - 004-select-batch-by-touch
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
  - 022-007-batch-management
  - 017-005-scanner-integration
enables_bolts:
  - 024-007-batch-management
  - 041-012-station-ui
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 023-007-batch-management

## Overview

A single selection operation recording the input method, advancing to the weigh view, and refusing identically on either path.

**Unit**: `007-batch-management` · **Wave 3** · 2 stories

## Objective

Implement batch selection by scan and by touch, converging on one operation.

## Stories Included

- **`003-select-batch-by-scan`** — `007-batch-management/stories/003-select-batch-by-scan.md`
- **`004-select-batch-by-touch`** — `007-batch-management/stories/004-select-batch-by-touch.md`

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

- `022-007-batch-management`
- `017-005-scanner-integration`

### Enables

- `024-007-batch-management`
- `041-012-station-ui`

## Expected Outcome

A single selection operation recording the input method, advancing to the weigh view, and refusing identically on either path.

## Test Expectations

Scan and touch selection asserting **identical resulting state**; unknown-id refusal naming the value; an active-batch guard; audit events recording the input method.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

One operation, two inputs — divergent paths would let the two drift. Recording *how* a batch was selected is cheap and is the first question asked after a wrong-batch incident. Touch must not depend on the scanner in any way (FR-33).
