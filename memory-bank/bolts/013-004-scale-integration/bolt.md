---
id: 013-004-scale-integration
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-live-weight-stream
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T09:26:40Z'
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
    artifact: adr-4-sse-for-the-weight-stream.md
  - name: implement
    completed: '2026-12-22T09:41:38Z'
    artifact: packages/api/src/scale/, packages/api/src/adapters/scale/
  - name: test
    completed: '2026-12-22T09:41:38Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 005-002-dummy-integrations
enables_bolts:
  - 014-004-scale-integration
  - 015-004-scale-integration
  - 016-004-scale-integration
  - 029-009-weighing-session
  - 043-012-station-ui
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 013-004-scale-integration

## Overview

An SSE endpoint delivering ≥10 Hz decimal samples with timestamps and a stability flag, measured within the latency budget.

**Unit**: `004-scale-integration` · **Wave 2** · 1 story

## Objective

Build the scale device session and the live weight stream end to end.

## Stories Included

- **`001-live-weight-stream`** — `004-scale-integration/stories/001-live-weight-stream.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → adr-4-sse-for-the-weight-stream.md
- ✅ **4. Implement** → `packages/api/src/scale/`, `adapters/scale/`
- ✅ **5. Test** → 136 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

SSE versus polling versus WebSocket for the weight stream, against the ≤200 ms budget

## Dependencies

### Requires

- `005-002-dummy-integrations`

### Enables

- `014-004-scale-integration`
- `015-004-scale-integration`
- `016-004-scale-integration`
- `029-009-weighing-session`
- `043-012-station-ui`

## Expected Outcome

An SSE endpoint delivering ≥10 Hz decimal samples with timestamps and a stability flag, measured within the latency budget.

## Test Expectations

**A measured p95 latency test, not an assumed one** — timestamp at the dummy, timestamp at render, assert ≤200 ms. Plus a 60 s sustained-rate test and a reconnect test. Evidence for Step 20.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The budget decomposes as ~100 ms sampling + ~100 ms transport and render, and **both halves must be measured** — spending the whole budget in one half is easy and surfaces only at the demo. Polling cannot meet it: a 200 ms interval consumes the budget entirely.
