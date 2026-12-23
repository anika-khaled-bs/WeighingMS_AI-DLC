---
id: 017-005-scanner-integration
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 001-scan-intake
  - 002-scan-classification
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T09:41:38Z'
completed: '2026-12-22T09:41:38Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T09:41:38Z'
    artifact: ddd-01-domain-model.md
  - name: implement
    completed: '2026-12-22T09:41:38Z'
    artifact: packages/api/src/scanner/, packages/api/src/adapters/scanner/
  - name: test
    completed: '2026-12-22T09:41:38Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 006-002-dummy-integrations
  - 010-003-orgatex-integration
enables_bolts:
  - 018-005-scanner-integration
  - 019-006-operator-identity
  - 023-007-batch-management
  - 026-008-recipe-and-materials
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 017-005-scanner-integration

## Overview

Scans delivered as typed identifiers — badge, batch, dyestuff, container or unrecognised — with rejection naming what was expected.

**Unit**: `005-scanner-integration` · **Wave 2** · 2 stories

## Objective

Build the scanner adapter: typed scan intake and configurable classification.

## Stories Included

- **`001-scan-intake`** — `005-scanner-integration/stories/001-scan-intake.md`
- **`002-scan-classification`** — `005-scanner-integration/stories/002-scan-classification.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `ddd-01-domain-model.md` + `ddd-02-technical-design.md`
- ✅ **2. Implement** → `packages/api/src/scanner/`, `adapters/scanner/`
- ✅ **3. Test** → 136 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `006-002-dummy-integrations`
- `010-003-orgatex-integration`

### Enables

- `018-005-scanner-integration`
- `019-006-operator-identity`
- `023-007-batch-management`
- `026-008-recipe-and-materials`

## Expected Outcome

Scans delivered as typed identifiers — badge, batch, dyestuff, container or unrecognised — with rejection naming what was expected.

## Test Expectations

Delivery and ordering tests; a wrong-kind test naming the actual kind; **the id/code regression test** — scanning `DYE-1180` while `DYE-4471-Y` is active must fail; a configuration-swap test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Typed identifiers at the boundary let the compiler prevent a whole class of confusion bugs. Label formats at FCI are unknown, so classification is configuration-driven. **Badge payloads must never be logged.**
