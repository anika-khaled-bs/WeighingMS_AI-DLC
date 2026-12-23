---
id: 035-010-audit-and-traceability
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 002-assemble-traceability-set
  - 003-export-traceability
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
  - 008-010-audit-and-traceability
  - 030-009-weighing-session
  - 021-006-operator-identity
enables_bolts:
  - 036-011-ticketing-and-printing
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 035-010-audit-and-traceability

## Overview

A complete per-batch set with lot, scale, calibration state, operator, overrides and audit events, exportable in a reproducible machine-readable form.

**Unit**: `010-audit-and-traceability` · **Wave 4** · 2 stories

## Objective

Assemble and export the traceability set — the artifact the station exists to produce.

## Stories Included

- **`002-assemble-traceability-set`** — `010-audit-and-traceability/stories/002-assemble-traceability-set.md`
- **`003-export-traceability`** — `010-audit-and-traceability/stories/003-export-traceability.md`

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

- `008-010-audit-and-traceability`
- `030-009-weighing-session`
- `021-006-operator-identity`

### Enables

- `036-011-ticketing-and-printing`

## Expected Outcome

A complete per-batch set with lot, scale, calibration state, operator, overrides and audit events, exportable in a reproducible machine-readable form.

## Test Expectations

**A recall test — the question the set exists to answer**: given lot `2026-0387`, find every batch it entered. Plus a golden-file export, a decimal test asserting `"24.000"` as a string, **a test that no credential material appears in the export**, and an authorisation plus audit-of-export test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Also sequenced after unit 009 for the same reason as bolt 034. **Security — an export is a disclosure boundary**: it leaves the station and may be forwarded on, so it carries operator identity but never authentication material, and taking a copy is itself auditable.
