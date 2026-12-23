---
id: 016-004-scale-integration
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 005-scale-unavailable
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T09:41:38Z'
completed: '2026-12-22T09:41:38Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T09:41:38Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T09:41:38Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T09:41:38Z'
    artifact: none - covered by ADR-4
  - name: implement
    completed: '2026-12-22T09:41:38Z'
    artifact: packages/api/src/scale/, packages/api/src/adapters/scale/
  - name: test
    completed: '2026-12-22T09:41:38Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 013-004-scale-integration
  - 007-002-dummy-integrations
enables_bolts:
  - 030-009-weighing-session
  - 039-012-station-ui
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 016-004-scale-integration

## Overview

Detection within 5 s via sample-arrival timeout, a cleared readout, refused confirmation, and recovery without restart.

**Unit**: `004-scale-integration` · **Wave 2** · 1 story

## Objective

Handle scale unavailability without ever showing a stale weight as live.

## Stories Included

- **`005-scale-unavailable`** — `004-scale-integration/stories/005-scale-unavailable.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → none - covered by ADR-4
- ✅ **4. Implement** → `packages/api/src/scale/`, `adapters/scale/`
- ✅ **5. Test** → 136 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `013-004-scale-integration`
- `007-002-dummy-integrations`

### Enables

- `030-009-weighing-session`
- `039-012-station-ui`

## Expected Outcome

Detection within 5 s via sample-arrival timeout, a cleared readout, refused confirmation, and recovery without restart.

## Test Expectations

Fault the scale mid-pour; **a specific test that the last value is not retained on screen**; recovery without restart; resume with prior components intact. Part of `STEP-30-failure-tests.md`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**The most dangerous failure mode in the product.** A stale number on a large, confident readout is worse than no number, because the operator trusts it. Disconnected, uncalibrated and over-range stay three distinct states — they imply three different operator actions.
