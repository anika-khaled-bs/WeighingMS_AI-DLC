---
id: 011-003-orgatex-integration
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 003-post-actual-consumption
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T09:26:40Z'
completed: '2026-12-22T09:26:40Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T09:26:40Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T09:26:40Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T09:26:40Z'
    artifact: none - covered by ADR-3 from bolt 009
  - name: implement
    completed: '2026-12-22T09:26:40Z'
    artifact: packages/api/src/orgatex/
  - name: test
    completed: '2026-12-22T09:26:40Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 009-003-orgatex-integration
enables_bolts:
  - 012-003-orgatex-integration
  - 034-007-batch-management
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 011-003-orgatex-integration

## Overview

Per-component postings carrying a deterministic idempotency key, with local records marked synced on acknowledgement.

**Unit**: `003-orgatex-integration` · **Wave 2** · 1 story

## Objective

Build the idempotent consumption write-back — the only write the station ever makes to OrgaTEX.

## Stories Included

- **`003-post-actual-consumption`** — `003-orgatex-integration/stories/003-post-actual-consumption.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → **skipped**: covered by ADR-3 (bolt 009)
- ✅ **4. Implement** → `packages/api/src/orgatex/`
- ✅ **5. Test** → 82 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `009-003-orgatex-integration`

### Enables

- `012-003-orgatex-integration`
- `034-007-batch-management`

## Expected Outcome

Per-component postings carrying a deterministic idempotency key, with local records marked synced on acknowledgement.

## Test Expectations

Round-trip value equality; **a double-post test asserting one stored record**; a failure test proving the local record survives and queues; a decimal test on 1241.5 g.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**The double-post test is the important one** — duplicate consumption corrupts MES stock, and a crash-retry is the normal path to it. C-02 is enforced at the adapter, not by convention.
