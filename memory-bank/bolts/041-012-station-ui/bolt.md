---
id: 041-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 004-batch-queue-view
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T12:50:09Z'
completed: '2026-12-22T12:50:09Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T12:50:09Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T12:50:09Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T12:50:09Z'
    artifact: test-walkthrough.md
requires_bolts:
  - 039-012-station-ui
  - 023-007-batch-management
enables_bolts:
  - 042-012-station-ui
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 3
---

# Bolt: 041-012-station-ui

## Overview

Rows rendered from the API, selectable by scan or touch, with refusals displayed and `QUEUED` batches visibly non-selectable.

**Unit**: `012-station-ui` · **Wave 5** · 1 story

## Objective

Build view 1 — the batch queue and selection.

## Stories Included

- **`004-batch-queue-view`** — `012-station-ui/stories/004-batch-queue-view.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `packages/web/src/`
- ✅ **3. Test** → 47 passing + `test-walkthrough.md` (gaps named)

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `039-012-station-ui`
- `023-007-batch-management`

### Enables

- `042-012-station-ui`

## Expected Outcome

Rows rendered from the API, selectable by scan or touch, with refusals displayed and `QUEUED` batches visibly non-selectable.

## Test Expectations

**Render from a live API with zero hard-coded rows, verified in the network tab** as `STEP-19-network.png`; scan and touch selection asserting identical state; a refusal-display test; a measured touch-target test; Playwright coverage of the selection path.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

`STEP-19-network.png` is the grader's **Rule 5** check — it proves data arrives over HTTP rather than being hard-coded. In the prototype the queue is unwired markup with no click handler, so all interaction here is new. Non-selectable rows must look non-selectable *before* being touched.
