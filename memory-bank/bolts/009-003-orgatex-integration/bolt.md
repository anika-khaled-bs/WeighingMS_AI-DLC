---
id: 009-003-orgatex-integration
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-read-batch-queue
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T07:58:28Z'
completed: '2026-12-22T09:07:32Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T09:07:32Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T09:07:32Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T09:07:32Z'
    artifact: adr-3-cache-is-never-authoritative.md
  - name: implement
    completed: '2026-12-22T09:07:32Z'
    artifact: packages/api/src/adapters/orgatex/, packages/api/src/orgatex/
  - name: test
    completed: '2026-12-22T09:07:32Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 004-002-dummy-integrations
  - 001-001-weighing-kernel
enables_bolts:
  - 010-003-orgatex-integration
  - 011-003-orgatex-integration
  - 022-007-batch-management
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 009-003-orgatex-integration

## Overview

A single adapter through which all MES access flows, with cached rows flagged non-authoritative and timestamped.

**Unit**: `003-orgatex-integration` · **Wave 2** · 1 story

## Objective

Build the OrgaTEX adapter port and the read path for the batch queue.

## Stories Included

- **`001-read-batch-queue`** — `003-orgatex-integration/stories/001-read-batch-queue.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → `adr-3-cache-is-never-authoritative.md`
- ✅ **4. Implement** → `adapters/orgatex/`, `orgatex/batch-cache.ts`, migration 2
- ✅ **5. Test** → 51 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

Cache versus master separation — how cached MES data is kept structurally distinguishable from WeighingMS-mastered data

## Dependencies

### Requires

- `004-002-dummy-integrations`
- `001-001-weighing-kernel`

### Enables

- `010-003-orgatex-integration`
- `011-003-orgatex-integration`
- `022-007-batch-management`

## Expected Outcome

A single adapter through which all MES access flows, with cached rows flagged non-authoritative and timestamped.

## Test Expectations

Contract test against the dummy; a flag test proving cached rows are marked non-authoritative; decimal fidelity; and an architectural test asserting no OrgaTEX client is imported outside this unit.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The cache is a read-through convenience for offline operation, **never a second source of truth** (C-01). The ADR matters because DR-03 is easy to state and easy to lose in a schema.
