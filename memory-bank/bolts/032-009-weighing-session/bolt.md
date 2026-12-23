---
id: 032-009-weighing-session
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 007-over-dose-response
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T12:50:09Z'
completed: '2026-12-22T13:01:49Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T13:01:49Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T13:01:49Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T13:01:49Z'
    artifact: none
  - name: implement
    completed: '2026-12-22T13:01:49Z'
    artifact: packages/api/src/session/, packages/api/src/traceability/
  - name: test
    completed: '2026-12-22T13:01:49Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 030-009-weighing-session
  - 003-001-weighing-kernel
enables_bolts:
  - 033-009-weighing-session
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 2
  avg_uncertainty: 3
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 032-009-weighing-session

## Overview

An `over` state refusing confirmation, a surplus figure from the server, and recovery when material is removed.

**Unit**: `009-weighing-session` · **Wave 4** · 1 story

## Objective

Implement the over-dose state and the defined response to it.

## Stories Included

- **`007-over-dose-response`** — `009-weighing-session/stories/007-over-dose-response.md`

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

## Dependencies

### Requires

- `030-009-weighing-session`
- `003-001-weighing-kernel`

### Enables

- `033-009-weighing-session`

## Expected Outcome

An `over` state refusing confirmation, a surplus figure from the server, and recovery when material is removed.

## Test Expectations

Over-dose at 94.6 g asserting the state and refused confirmation; **surplus tests against both conventions, marked pending**; a recovery test; an audit test. Evidence `STEP-24-overshoot-ui.png`, `-test.png`, `-decision.md`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**🚫 BLOCKED — two decisions due at Workbook Step 24.** (1) Surplus arithmetic: `actual − target` (prototype) versus `actual − (target + tol)` (brief §16) — 2.4 g versus 1.9 g for Yellow RGB at 96.4 g. (2) Whether to suggest compensation at all (A-08) — the prototype's table fits a flat +2.6% rescale, but that shape is **inferred from two literals in static markup that never recalculates**. Rescaling a recipe to match an overshoot changes the shade, so this is a process decision for FCI. **Do not infer the rule from the mock-up.**
