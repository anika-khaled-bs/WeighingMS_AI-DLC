---
id: 045-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 009-function-keys-and-touch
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
  - 044-012-station-ui
  - 021-006-operator-identity
enables_bolts: []
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 3
---

# Bolt: 045-012-station-ui

## Overview

Each key performing its labelled action through the same guarded operation as its button, with all targets ≥15 mm and visible focus.

**Unit**: `012-station-ui` · **Wave 5** · 1 story

## Objective

Wire function keys F1–F4 and audit every touch target.

## Stories Included

- **`009-function-keys-and-touch`** — `012-station-ui/stories/009-function-keys-and-touch.md`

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

- `044-012-station-ui`
- `021-006-operator-identity`

### Enables

- *None* — terminal bolt

## Expected Outcome

Each key performing its labelled action through the same guarded operation as its button, with all targets ≥15 mm and visible focus.

## Test Expectations

One test per key asserting **a state-identical result to pressing the button**; a disabled-key test; **a measured touch-target audit across every interactive element**; **an authorisation test via the key path**; a full keyboard-only Playwright traversal. Part of Step 28.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Security — function keys are a second input path to the same actions.** If authorisation lives in button handlers, the key path ships unguarded; both converge on the guarded operation from bolt 021. The prototype has labels only — **there is no `keydown` listener anywhere in the file**. 15 mm is physical, so the test must convert from panel DPI rather than assume pixels.
