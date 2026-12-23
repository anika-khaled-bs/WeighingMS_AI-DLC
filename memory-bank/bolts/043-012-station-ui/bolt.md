---
id: 043-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 006-weigh-readout
  - 007-tolerance-band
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
  - 042-012-station-ui
  - 013-004-scale-integration
  - 029-009-weighing-session
  - 030-009-weighing-session
enables_bolts:
  - 044-012-station-ui
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 3
  avg_uncertainty: 1
  max_dependencies: 4
  testing_scope: 3
---

# Bolt: 043-012-station-ui

## Overview

A large SSE-driven readout with target and still-to-weigh, and a bar drawing the band and target line on a per-component axis.

**Unit**: `012-station-ui` · **Wave 5** · 2 stories

## Objective

Build view 2's readout and the progress bar with its tolerance band.

## Stories Included

- **`006-weigh-readout`** — `012-station-ui/stories/006-weigh-readout.md`
- **`007-tolerance-band`** — `012-station-ui/stories/007-tolerance-band.md`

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

- `042-012-station-ui`
- `013-004-scale-integration`
- `029-009-weighing-session`
- `030-009-weighing-session`

### Enables

- `044-012-station-ui`

## Expected Outcome

A large SSE-driven readout with target and still-to-weigh, and a bar drawing the band and target line on a per-component axis.

## Test Expectations

**A measured p95 latency test**; zone colour transitions at the Step 22 boundaries; **a stale-value test** — fault the scale, assert the readout clears; **band visibility asserted for all five components, Yellow RGB being decisive**; an axis test proving the per-component maximum is used, not capacity. Evidence `STEP-20-weigh-screen.png`, `STEP-22-tolerance-ui.png`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**The axis maximum is a presentation parameter, not scale capacity** (Finding 10.5) — on a 3 kg capacity axis, Yellow RGB's ±0.5 g band spans 0.03% of the bar and vanishes. The zone arrives in the projection; recomputing it client-side would duplicate the core safety rule in the least trustworthy place. Only the readout subtree re-renders, or 10 Hz will miss the budget.
