---
id: 022-007-batch-management
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-display-batch-queue
  - 002-batch-eligibility
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T10:18:22Z'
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
  - 009-003-orgatex-integration
enables_bolts:
  - 023-007-batch-management
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 022-007-batch-management

## Overview

A `QueueView` carrying eligibility **and its reason**, with `QUEUED` batches visible but refused.

**Unit**: `007-batch-management` · **Wave 3** · 2 stories

## Objective

Model the batch aggregate and implement the queue projection with server-side eligibility.

## Stories Included

- **`001-display-batch-queue`** — `007-batch-management/stories/001-display-batch-queue.md`
- **`002-batch-eligibility`** — `007-batch-management/stories/002-batch-eligibility.md`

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

### ADR expected

Cache-backed batch selection — selecting against cached MES state without creating a second source of truth

## Dependencies

### Requires

- `009-003-orgatex-integration`

### Enables

- `023-007-batch-management`

## Expected Outcome

A `QueueView` carrying eligibility **and its reason**, with `QUEUED` batches visible but refused.

## Test Expectations

A status table test asserting accept or refuse with the exact reason; **a test that `QUEUED` is refused** — the deliberate divergence from the prototype; a test that `WEIGHING` is accepted, proving resume works; a test that eligibility is unreachable from client code.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The prototype permits selecting `QUEUED` batches; D-06 **rejects** that as contrary to BR-03. A divergence from the prototype needs a test, or a later reader will "fix" it back. `WEIGHING` is selectable solely so NFR-06 is satisfiable.
