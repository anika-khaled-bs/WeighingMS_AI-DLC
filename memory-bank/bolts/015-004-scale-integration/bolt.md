---
id: 015-004-scale-integration
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 003-calibration-block
  - 004-scale-capability-registry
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
  - 003-001-weighing-kernel
  - 007-002-dummy-integrations
enables_bolts:
  - 030-009-weighing-session
  - 031-009-weighing-session
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 015-004-scale-integration

## Overview

Weighing blocked on an uncalibrated scale, calibration state recorded per reading, and the stream switching source as components change.

**Unit**: `004-scale-integration` · **Wave 2** · 2 stories

## Objective

Add calibration gating and the scale capability registry that routes each component to its instrument.

## Stories Included

- **`003-calibration-block`** — `004-scale-integration/stories/003-calibration-block.md`
- **`004-scale-capability-registry`** — `004-scale-integration/stories/004-scale-capability-registry.md`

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
- `003-001-weighing-kernel`
- `007-002-dummy-integrations`

### Enables

- `030-009-weighing-session`
- `031-009-weighing-session`

## Expected Outcome

Weighing blocked on an uncalibrated scale, calibration state recorded per reading, and the stream switching source as components change.

## Test Expectations

Block-on-start and mid-session lapse with prior records intact; **a switch test asserting the stream source actually changed** at Yellow RGB → Sodium Sulphate, not just the label. Evidence `STEP-21-scale-switch.png`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Fail closed**: a device that cannot report calibration state is treated as blocking. Keep *capacity* and the progress bar's *axis maximum* as distinct names in code — conflating them breaks the band rendering.
