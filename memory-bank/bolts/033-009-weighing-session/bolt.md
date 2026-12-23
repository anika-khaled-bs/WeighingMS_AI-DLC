---
id: 033-009-weighing-session
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 008-supervisor-override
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
  - 032-009-weighing-session
  - 021-006-operator-identity
enables_bolts: []
requires_units: []
blocks: false
wave: 4
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 033-009-weighing-session

## Overview

An out-of-tolerance reading confirmable only with supervisor credentials and a recorded reason, marked overridden everywhere it appears.

**Unit**: `009-weighing-session` · **Wave 4** · 1 story

## Objective

Implement supervisor override of a tolerance failure.

## Stories Included

- **`008-supervisor-override`** — `009-weighing-session/stories/008-supervisor-override.md`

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

- `032-009-weighing-session`
- `021-006-operator-identity`

### Enables

- *None* — terminal bolt

## Expected Outcome

An out-of-tolerance reading confirmable only with supervisor credentials and a recorded reason, marked overridden everywhere it appears.

## Test Expectations

Override with supervisor credentials versus operator credentials; refusal with no reason; **a test that the summary and ticket both report overridden status**; a test that the override does not carry to the next component.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Security — an override is a deliberate, attributable exception to the core safety rule.** Its entire value is attributability: an override without a named approver and a reason is *worse* than none, because it creates a compliant-looking record of a non-compliant weighing. The flag must propagate to summary, ticket and MES posting; suppressing it anywhere is a correctness failure.
