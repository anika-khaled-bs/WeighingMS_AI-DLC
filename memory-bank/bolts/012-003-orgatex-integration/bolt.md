---
id: 012-003-orgatex-integration
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 004-offline-sync-queue
  - 005-integration-health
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
  - 011-003-orgatex-integration
  - 007-002-dummy-integrations
enables_bolts:
  - 039-012-station-ui
requires_units: []
blocks: false
wave: 2
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 012-003-orgatex-integration

## Overview

A batch weighable start-to-finish with the MES faulted, everything posted in creation order once it returns, and an honest status projection.

**Unit**: `003-orgatex-integration` · **Wave 2** · 2 stories

## Objective

Make offline weighing real: a durable `SYNC_ENTRY` queue with ordered retry, plus link health and cache age.

## Stories Included

- **`004-offline-sync-queue`** — `003-orgatex-integration/stories/004-offline-sync-queue.md`
- **`005-integration-health`** — `003-orgatex-integration/stories/005-integration-health.md`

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

- `011-003-orgatex-integration`
- `007-002-dummy-integrations`

### Enables

- `039-012-station-ui`

## Expected Outcome

A batch weighable start-to-finish with the MES faulted, everything posted in creation order once it returns, and an honest status projection.

## Test Expectations

A full offline cycle on B-24187; an ordering test; **a restart test with a non-empty queue**; a backoff test; link transitions detected within 5 s. Part of `STEP-30-failure-tests.md`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Pairs with bolt 011: idempotency plus ordered retry is the design, and neither half works alone. The restart test is what catches an in-memory queue. Cache age is the detail that makes DR-03 visible rather than theoretical.
