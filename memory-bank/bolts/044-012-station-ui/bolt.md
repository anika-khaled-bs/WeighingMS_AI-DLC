---
id: 044-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 008-completion-view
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
  - 043-012-station-ui
  - 034-007-batch-management
  - 038-011-ticketing-and-printing
enables_bolts:
  - 045-012-station-ui
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 3
---

# Bolt: 044-012-station-ui

## Overview

A computed summary and total, overridden components shown as overridden, a preview matching the print payload, and honest write-back state.

**Unit**: `012-station-ui` · **Wave 5** · 1 story

## Objective

Build view 3 — completion summary, ticket preview, print and next batch.

## Stories Included

- **`008-completion-view`** — `012-station-ui/stories/008-completion-view.md`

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

- `043-012-station-ui`
- `034-007-batch-management`
- `038-011-ticketing-and-printing`

### Enables

- `045-012-station-ui`

## Expected Outcome

A computed summary and total, overridden components shown as overridden, a preview matching the print payload, and honest write-back state.

## Test Expectations

Assert the total renders as **`35.322 kg` computed from the five actuals**, not the literal; a derived-verdict test; a preview-versus-print equality test; **a printer-down test asserting the view still reports complete and posted**; a next-batch state-clearing test. Evidence `STEP-25-confirmation.png`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The prototype's total is **arithmetically correct for the seed data**, which makes hard-coding it tempting and undetectable by eye — so the test asserts it against API data. Neither Print nor Next batch has a listener in the prototype. *Recorded locally* and *accepted by OrgaTEX* must stay visibly distinct.
