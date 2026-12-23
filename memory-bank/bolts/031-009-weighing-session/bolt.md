---
id: 031-009-weighing-session
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 005-component-progression
  - 006-quit-active-component
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T11:02:24Z'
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
  - 030-009-weighing-session
  - 015-004-scale-integration
enables_bolts:
  - 034-007-batch-management
  - 042-012-station-ui
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 3
---

# Bolt: 031-009-weighing-session

## Overview

Automatic advance to the next pending component with the scale re-selected and per-component state reset, plus a quit path that writes no record.

**Unit**: `009-weighing-session` · **Wave 4** · 2 stories

## Objective

Implement progression through components and quitting an active one.

## Stories Included

- **`005-component-progression`** — `009-weighing-session/stories/005-component-progression.md`
- **`006-quit-active-component`** — `009-weighing-session/stories/006-quit-active-component.md`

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
- `015-004-scale-integration`

### Enables

- `034-007-batch-management`
- `042-012-station-ui`

## Expected Outcome

Automatic advance to the next pending component with the scale re-selected and per-component state reset, plus a quit path that writes no record.

## Test Expectations

All five seed components confirmed in turn with **a scale-switch assertion** at Yellow RGB → Sodium Sulphate; a reopen-done refusal; **a test distinguishing quit from re-tare**; a resume test mid-batch. This sequence is `STEP-23-five-component-demo.mp4`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Resetting per-component state is where bugs hide** — a carried-over verification would let the next component be weighed without its own identity check, defeating FR-07. The prototype binds `Quit` and `Re-tare` to the same `reset()`, so it cannot distinguish them; this bolt defines the difference.
