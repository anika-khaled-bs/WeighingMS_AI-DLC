---
id: 029-009-weighing-session
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-display-target
  - 002-display-still-to-weigh
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T10:28:44Z'
completed: '2026-12-22T11:02:24Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T11:02:24Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T11:02:24Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T11:02:24Z'
    artifact: none
  - name: implement
    completed: '2026-12-22T11:02:24Z'
    artifact: packages/api/src/session/, packages/api/src/traceability/
  - name: test
    completed: '2026-12-22T11:02:24Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 025-008-recipe-and-materials
  - 013-004-scale-integration
  - 003-001-weighing-kernel
enables_bolts:
  - 030-009-weighing-session
  - 043-012-station-ui
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 029-009-weighing-session

## Overview

A `WeighView` carrying live value, target, tolerance, remaining and zone, updating inside the ≤200 ms budget.

**Unit**: `009-weighing-session` · **Wave 4** · 2 stories

## Objective

Model the weighing session aggregate and project the target and still-to-weigh cells.

## Stories Included

- **`001-display-target`** — `009-weighing-session/stories/001-display-target.md`
- **`002-display-still-to-weigh`** — `009-weighing-session/stories/002-display-still-to-weigh.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → none
- ✅ **4. Implement** → `packages/api/src/session/`, `traceability/`
- ✅ **5. Test** → 262 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

The session aggregate and `WEIGHING_RECORD` boundary — what the session owns versus what the batch owns

## Dependencies

### Requires

- `025-008-recipe-and-materials`
- `013-004-scale-integration`
- `003-001-weighing-kernel`

### Enables

- `030-009-weighing-session`
- `043-012-station-ui`

## Expected Outcome

A `WeighView` carrying live value, target, tolerance, remaining and zone, updating inside the ≤200 ms budget.

## Test Expectations

Target and remaining for every seed component; **a clamp test** — 96.4 g against 94.0 g shows 0, not −2.4; a latency test confirming the projection stays inside the NFR-01 budget.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Still-to-weigh is the number operators act on: the live weight says where they are, this says what to do. Computed server-side so the browser performs no weighing arithmetic (boundary B5).
