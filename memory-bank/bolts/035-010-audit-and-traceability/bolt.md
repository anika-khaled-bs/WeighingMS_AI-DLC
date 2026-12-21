---
id: 035-010-audit-and-traceability
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: planned
stories:
  - 002-assemble-traceability-set
  - 003-export-traceability
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["008-010-audit-and-traceability", "030-009-weighing-session", "021-006-operator-identity"]
enables_bolts: ["036-011-ticketing-and-printing"]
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

- [ ] **1. Domain Model** (required) → `ddd-01-domain-model.md`
- [ ] **2. Technical Design** (required) → `ddd-02-technical-design.md`
- [ ] **3. ADR Analysis** (optional — none anticipated) → `adr-{n}-{slug}.md`
- [ ] **4. Implement** (required) → source code
- [ ] **5. Test** (required) → tests + `ddd-03-test-report.md`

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
