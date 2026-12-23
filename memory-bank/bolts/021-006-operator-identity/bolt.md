---
id: 021-006-operator-identity
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 003-supervisor-step-up
  - 004-role-authorisation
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
  - 020-006-operator-identity
enables_bolts:
  - 030-009-weighing-session
  - 033-009-weighing-session
  - 035-010-audit-and-traceability
  - 045-012-station-ui
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 021-006-operator-identity

## Overview

Privileged actions demanding supervisor badge and PIN at the moment of use, authorising exactly one action, with a centralised fail-closed decision function.

**Unit**: `006-operator-identity` · **Wave 3** · 2 stories

## Objective

Build supervisor step-up and the single authorisation decision function.

## Stories Included

- **`003-supervisor-step-up`** — `006-operator-identity/stories/003-supervisor-step-up.md`
- **`004-role-authorisation`** — `006-operator-identity/stories/004-role-authorisation.md`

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

- `020-006-operator-identity`

### Enables

- `030-009-weighing-session`
- `033-009-weighing-session`
- `035-010-audit-and-traceability`
- `045-012-station-ui`

## Expected Outcome

Privileged actions demanding supervisor badge and PIN at the moment of use, authorising exactly one action, with a centralised fail-closed decision function.

## Test Expectations

Operator credentials refused; **an audit test asserting both identities, the action and the reason**; a role × action matrix; **a fail-closed test** proving an unregistered action is refused; a test that key paths hit the same check as button paths.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Security — step-up must not become a session upgrade.** A lingering elevation would let an operator keep overriding after a supervisor walked away, which is the exact failure NFR-12 exists to prevent. Defaulting to permitted is how authorisation gaps ship, so the registry type enforces refusal.
