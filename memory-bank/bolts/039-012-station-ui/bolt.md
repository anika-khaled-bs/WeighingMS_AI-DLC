---
id: 039-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 001-station-shell
  - 002-status-strip
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T11:53:59Z'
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
  - 024-007-batch-management
  - 020-006-operator-identity
  - 012-003-orgatex-integration
  - 016-004-scale-integration
  - 018-005-scanner-integration
  - 038-011-ticketing-and-printing
enables_bolts:
  - 040-012-station-ui
  - 041-012-station-ui
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 6
  testing_scope: 3
---

# Bolt: 039-012-station-ui

## Overview

A frame carrying batch context and operator chip across all views, with device health, cache age and pending sync count.

**Unit**: `012-station-ui` · **Wave 5** · 2 stories

## Objective

Build the persistent shell and the status strip.

## Stories Included

- **`001-station-shell`** — `012-station-ui/stories/001-station-shell.md`
- **`002-status-strip`** — `012-station-ui/stories/002-status-strip.md`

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

- `024-007-batch-management`
- `020-006-operator-identity`
- `012-003-orgatex-integration`
- `016-004-scale-integration`
- `018-005-scanner-integration`
- `038-011-ticketing-and-printing`

### Enables

- `040-012-station-ui`
- `041-012-station-ui`

## Expected Outcome

A frame carrying batch context and operator chip across all views, with device health, cache age and pending sync count.

## Test Expectations

Shell present in all three views; **a source check asserting no seed value appears in any component**; one fault test per device asserting the strip reflects it within 5 s; a cache-age display test; **a two-simultaneous-faults test** asserting neither masks the other.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**The UI is built last, deliberately** — wired to real endpoints from its first commit, never to a fixture that would later have to be removed. D-01: the prototype's CSS and `--hmi-*` tokens are reused verbatim, its JavaScript logic is rewritten from requirements. The harness (screen switcher, simulate buttons, notes, pins, footer) is **not** carried over.
