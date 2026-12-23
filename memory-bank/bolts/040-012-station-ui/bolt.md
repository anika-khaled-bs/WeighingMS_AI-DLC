---
id: 040-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 003-login-screen
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T12:50:09Z'
completed: '2026-12-22T12:50:09Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T12:50:09Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T12:50:09Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T12:50:09Z'
    artifact: test-walkthrough.md
requires_bolts:
  - 039-012-station-ui
  - 019-006-operator-identity
  - 018-005-scanner-integration
enables_bolts: []
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 1
  avg_uncertainty: 3
  max_dependencies: 3
  testing_scope: 3
---

# Bolt: 040-012-station-ui

## Overview

A badge-scan plus masked-PIN flow on gloved-size targets, with no view reachable without a session.

**Unit**: `012-station-ui` · **Wave 5** · 1 story

## Objective

Build the login screen.

## Stories Included

- **`003-login-screen`** — `012-station-ui/stories/003-login-screen.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `packages/web/src/`
- ✅ **3. Test** → 47 passing + `test-walkthrough.md` (gaps named)

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `039-012-station-ui`
- `019-006-operator-identity`
- `018-005-scanner-integration`

### Enables

- *None* — terminal bolt

## Expected Outcome

A badge-scan plus masked-PIN flow on gloved-size targets, with no view reachable without a session.

## Test Expectations

The full login flow; **a measured key-size test ≥15 mm**; a masking test asserting the PIN never renders in clear text; a generic-message test; **a router test that no view is reachable without a session**.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**🚫 Carries the bolt 018 decision** — whether a manual credential-entry path is needed. **Security: the PIN must never appear in a log, a DOM attribute, dev-tools state or an error message, and browser autofill must be suppressed** — autofill on a shared terminal is a credential leak. No login exists in the prototype; this screen is designed from requirements.
