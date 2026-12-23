---
id: 036-011-ticketing-and-printing
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 001-assemble-ticket
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T11:02:24Z'
completed: '2026-12-22T11:16:26Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T11:16:26Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T11:16:26Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T11:16:26Z'
    artifact: test-walkthrough.md
requires_bolts:
  - 034-007-batch-management
  - 035-010-audit-and-traceability
enables_bolts:
  - 037-011-ticketing-and-printing
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 036-011-ticketing-and-printing

## Overview

A ticket with batch context and one line per component, reporting the **recorded** verdict.

**Unit**: `011-ticketing-and-printing` · **Wave 5** · 1 story

## Objective

Assemble ticket content from confirmed records.

## Stories Included

- **`001-assemble-ticket`** — `011-ticketing-and-printing/stories/001-assemble-ticket.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `packages/api/src/ticketing/`, `adapters/printer/`
- ✅ **3. Test** → 287 passing + `test-walkthrough.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `034-007-batch-management`
- `035-010-audit-and-traceability`

### Enables

- `037-011-ticketing-and-printing`

## Expected Outcome

A ticket with batch context and one line per component, reporting the **recorded** verdict.

## Test Expectations

A full B-24187 ticket with five lines; **a test that the verdict is read from the record, not recomputed**; an override test; a decimal test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Recomputing the verdict would be subtly wrong: an override-confirmed record *is* out of tolerance, so recomputation would print a contradiction or, worse, a falsehood. `ALL WITHIN TOLERANCE` is derived, never asserted. The prototype's ticket is invented and says so.
