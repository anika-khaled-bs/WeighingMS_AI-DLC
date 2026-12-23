---
id: 005-002-dummy-integrations
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 002-dummy-scale-api
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T05:38:55Z'
completed: '2026-12-22T07:37:05Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T07:37:05Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T07:37:05Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T07:37:05Z'
    artifact: test-walkthrough.md
requires_bolts: []
enables_bolts:
  - 007-002-dummy-integrations
  - 013-004-scale-integration
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 0
  testing_scope: 2
---

# Bolt: 005-002-dummy-integrations

## Overview

Two configured scales (3 kg, 32 kg) streaming decimal samples with monotonic timestamps, landing inside or outside tolerance on command.

**Unit**: `002-dummy-integrations` · **Wave 1** · 1 story

## Objective

Build the Dummy Scale: a believable pour ramp at ≥10 Hz with stability reporting and tare/zero commands.

## Stories Included

- **`002-dummy-scale-api`** — `002-dummy-integrations/stories/002-dummy-scale-api.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `src/scale/` + `implementation-walkthrough.md`
- ✅ **3. Test** → 42 passing + `test-walkthrough.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- *None* — executable immediately

### Enables

- `007-002-dummy-integrations`
- `013-004-scale-integration`

## Expected Outcome

Two configured scales (3 kg, 32 kg) streaming decimal samples with monotonic timestamps, landing inside or outside tolerance on command.

## Test Expectations

Sustained ≥10 Hz, landing-zone assertions for both pour modes across every seed component, monotonic timestamps, and a tare test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Ramp modelled on the prototype's `step = max(target × 0.004, remaining × 0.055)` — harness code, but exactly the right model for a dummy device. **Must never log the stream.**
