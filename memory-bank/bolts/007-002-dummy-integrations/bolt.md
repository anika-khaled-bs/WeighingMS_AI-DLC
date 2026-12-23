---
id: 007-002-dummy-integrations
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 005-seed-scenario-and-fault-injection
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T07:41:52Z'
completed: '2026-12-22T07:43:56Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T07:43:56Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T07:43:56Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T07:43:56Z'
    artifact: test-walkthrough.md
requires_bolts:
  - 004-002-dummy-integrations
  - 005-002-dummy-integrations
  - 006-002-dummy-integrations
enables_bolts:
  - 012-003-orgatex-integration
  - 015-004-scale-integration
  - 016-004-scale-integration
  - 018-005-scanner-integration
  - 038-011-ticketing-and-printing
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 007-002-dummy-integrations

## Overview

One reloadable scenario with all five components at documented values, batches in several statuses, and switches faulting each device plus calibration.

**Unit**: `002-dummy-integrations` · **Wave 1** · 1 story

## Objective

Assemble the B-24187 seed scenario and the per-device fault switches.

## Stories Included

- **`005-seed-scenario-and-fault-injection`** — `002-dummy-integrations/stories/005-seed-scenario-and-fault-injection.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `src/scenario/faults.ts`
- ✅ **3. Test** → 82 passing + `test-walkthrough.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `004-002-dummy-integrations`
- `005-002-dummy-integrations`
- `006-002-dummy-integrations`

### Enables

- `012-003-orgatex-integration`
- `015-004-scale-integration`
- `016-004-scale-integration`
- `018-005-scanner-integration`
- `038-011-ticketing-and-printing`

## Expected Outcome

One reloadable scenario with all five components at documented values, batches in several statuses, and switches faulting each device plus calibration.

## Test Expectations

A fixture test pinning the exact seed values, one test per fault switch asserting the station-observable symptom, and an idempotent reload. Exported as **`STEP-17-dummy-data.json`**.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Preserve the id/code mismatch** in the seed data (`DYE-4471-B` carries code `DYE-1180`): it is a genuine trap and the cheapest proof that matching is keyed on `code`. Without the fault switches, every failure requirement is untestable.
