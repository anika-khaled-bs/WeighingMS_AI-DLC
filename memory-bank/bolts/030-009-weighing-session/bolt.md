---
id: 030-009-weighing-session
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 003-confirm-within-tolerance
  - 004-record-confirmed-weighing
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
    artifact: adr-7-immutable-records-and-corrections.md
  - name: implement
    completed: '2026-12-22T11:02:24Z'
    artifact: packages/api/src/session/, packages/api/src/traceability/
  - name: test
    completed: '2026-12-22T11:02:24Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 029-009-weighing-session
  - 002-001-weighing-kernel
  - 028-008-recipe-and-materials
  - 015-004-scale-integration
  - 016-004-scale-integration
  - 008-010-audit-and-traceability
  - 021-006-operator-identity
enables_bolts:
  - 031-009-weighing-session
  - 032-009-weighing-session
  - 035-010-audit-and-traceability
  - 043-012-station-ui
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 3
  avg_uncertainty: 1
  max_dependencies: 7
  testing_scope: 2
---

# Bolt: 030-009-weighing-session

## Overview

Confirmation accepted only in the `ok` zone with every precondition met, and a `WEIGHING_RECORD` written durably before the operator is told it succeeded.

**Unit**: `009-weighing-session` · **Wave 4** · 2 stories

## Objective

**The product's core bolt**: server-side confirmation gating and the durable immutable record.

## Stories Included

- **`003-confirm-within-tolerance`** — `009-weighing-session/stories/003-confirm-within-tolerance.md`
- **`004-record-confirmed-weighing`** — `009-weighing-session/stories/004-record-confirmed-weighing.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → adr-7-immutable-records-and-corrections.md
- ✅ **4. Implement** → `packages/api/src/session/`, `traceability/`
- ✅ **5. Test** → 262 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

Immutability and corrections (DR-02) — enforcing an append-only record with no update path, and modelling a correction as a new record

## Dependencies

### Requires

- `029-009-weighing-session`
- `002-001-weighing-kernel`
- `028-008-recipe-and-materials`
- `015-004-scale-integration`
- `016-004-scale-integration`
- `008-010-audit-and-traceability`
- `021-006-operator-identity`

### Enables

- `031-009-weighing-session`
- `032-009-weighing-session`
- `035-010-audit-and-traceability`
- `043-012-station-ui`

## Expected Outcome

Confirmation accepted only in the `ok` zone with every precondition met, and a `WEIGHING_RECORD` written durably before the operator is told it succeeded.

## Test Expectations

**The Step 22 boundary set as the contract**, plus **an API-level test bypassing the UI entirely with an out-of-tolerance value** — the test that proves boundary B5 is real. Plus a `near`-zone refusal test, refusals for unstable/uncalibrated/unavailable scale, an immutability test at the persistence layer, and **a crash-durability test**.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The widest dependency set in the plan, because confirmation is the point where every precondition converges: zone, identity, lot, container, tare, calibration, availability, authorisation and audit. Each needs its own refusal reason, or the operator cannot tell what to fix. **Durability before acknowledgement** — telling the operator "confirmed" and losing it is the worst available failure.
