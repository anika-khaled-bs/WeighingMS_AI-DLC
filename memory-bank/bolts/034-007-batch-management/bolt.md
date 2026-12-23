---
id: 034-007-batch-management
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 006-complete-batch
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
  - 031-009-weighing-session
  - 011-003-orgatex-integration
enables_bolts:
  - 036-011-ticketing-and-printing
  - 044-012-station-ui
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 3
---

# Bolt: 034-007-batch-management

## Overview

A terminal complete state with a derived summary and total, triggering the OrgaTEX posting and the ticket.

**Unit**: `007-batch-management` · **Wave 4** · 1 story

## Objective

Close the batch: completion transition, computed summary, and write-back trigger.

## Stories Included

- **`006-complete-batch`** — `007-batch-management/stories/006-complete-batch.md`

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

- `031-009-weighing-session`
- `011-003-orgatex-integration`

### Enables

- `036-011-ticketing-and-printing`
- `044-012-station-ui`

## Expected Outcome

A terminal complete state with a derived summary and total, triggering the OrgaTEX posting and the ticket.

## Test Expectations

Complete B-24187 asserting the summary totals **`35.3221 kg` from computed actuals**; a derived-verdict test; **a printer-down test asserting completion and posting still succeed**; an immutability test; an incomplete-completion refusal naming outstanding components.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Sequenced **after** unit 009 despite belonging to a Wave 3 unit — completion needs confirmed records. Story-level planning exposed what unit-level planning could not. Printing independence is structural: completion does not await a print result at all.
