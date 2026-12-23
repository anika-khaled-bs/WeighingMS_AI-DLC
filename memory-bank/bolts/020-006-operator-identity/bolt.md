---
id: 020-006-operator-identity
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 002-session-persistence
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T10:18:22Z'
completed: '2026-12-22T10:18:22Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T10:18:22Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T10:18:22Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T10:18:22Z'
    artifact: none - covered by ADR-5
  - name: implement
    completed: '2026-12-22T10:18:22Z'
    artifact: packages/api/src/identity/
  - name: test
    completed: '2026-12-22T10:18:22Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 019-006-operator-identity
enables_bolts:
  - 021-006-operator-identity
  - 039-012-station-ui
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 020-006-operator-identity

## Overview

Sessions surviving restart, idle timeout, clean logout, and distinct audit events for login, restore and logout.

**Unit**: `006-operator-identity` · **Wave 3** · 1 story

## Objective

Persist sessions so an interrupted batch can resume, and end them when they should end.

## Stories Included

- **`002-session-persistence`** — `006-operator-identity/stories/002-session-persistence.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → none - covered by ADR-5
- ✅ **4. Implement** → `packages/api/src/identity/`
- ✅ **5. Test** → 170 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `019-006-operator-identity`

### Enables

- `021-006-operator-identity`
- `039-012-station-ui`

## Expected Outcome

Sessions surviving restart, idle timeout, clean logout, and distinct audit events for login, restore and logout.

## Test Expectations

**Restart mid-batch asserting resume to the same component** with prior confirmations intact; an idle-timeout test; a logout test clearing all session state.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

NFR-06 requires resuming an interrupted session, and operator identity is part of what must resume — otherwise resume attributes work to nobody. **Restore must not re-grant a supervisor step-up.**
