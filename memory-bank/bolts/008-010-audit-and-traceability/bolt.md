---
id: 008-010-audit-and-traceability
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-append-audit-events
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T07:53:29Z'
completed: '2026-12-22T07:58:28Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T07:58:28Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T07:58:28Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T07:58:28Z'
    artifact: none - append-only enforcement is specified by DR-02, not chosen here
  - name: implement
    completed: '2026-12-22T07:58:28Z'
    artifact: packages/api/src/audit/, packages/api/src/db/
  - name: test
    completed: '2026-12-22T07:58:28Z'
    artifact: ddd-03-test-report.md
requires_bolts: []
enables_bolts:
  - 019-006-operator-identity
  - 030-009-weighing-session
  - 035-010-audit-and-traceability
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 0
  testing_scope: 1
---

# Bolt: 008-010-audit-and-traceability

## Overview

A durable `AuditEvent` append port that refuses update and delete, writing before the triggering action is acknowledged.

**Unit**: `010-audit-and-traceability` · **Wave 1** · 1 story

## Objective

Build the append-only audit trail with a closed event-type enumeration.

## Stories Included

- **`001-append-audit-events`** — `010-audit-and-traceability/stories/001-append-audit-events.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → **skipped**: DR-02 already specifies append-only; the trigger is the mechanism, not a decision
- ✅ **4. Implement** → `packages/api/src/audit/`, `packages/api/src/db/`
- ✅ **5. Test** → 33 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

Append-only enforcement — schema-level immutability with no update path, given no ORM is in use

## Dependencies

### Requires

- *None* — executable immediately

### Enables

- `019-006-operator-identity`
- `030-009-weighing-session`
- `035-010-audit-and-traceability`

## Expected Outcome

A durable `AuditEvent` append port that refuses update and delete, writing before the triggering action is acknowledged.

## Test Expectations

One test per event type; immutability asserted at the persistence layer; **a log-hygiene test grepping written events for credential material**; a crash-durability test; and a test that weight samples are *not* audited.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Security — the trail must not become a credential leak.** It records authentication *events*, never authentication *material*; trails get exported to auditors. Auditing 10 Hz samples would produce ~36,000 events per batch and bury the dozen that matter.
