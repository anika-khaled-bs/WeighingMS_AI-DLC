---
id: 038-011-ticketing-and-printing
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 003-print-ticket
  - 004-printer-unavailable
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T11:16:26Z'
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
  - 037-011-ticketing-and-printing
  - 006-002-dummy-integrations
  - 007-002-dummy-integrations
enables_bolts:
  - 039-012-station-ui
  - 044-012-station-ui
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 038-011-ticketing-and-printing

## Overview

A printer adapter emitting a neutral payload, a durable reprint queue, and printer health on the strip.

**Unit**: `011-ticketing-and-printing` · **Wave 5** · 2 stories

## Objective

Dispatch tickets and keep them reprintable when the printer is down.

## Stories Included

- **`003-print-ticket`** — `011-ticketing-and-printing/stories/003-print-ticket.md`
- **`004-printer-unavailable`** — `011-ticketing-and-printing/stories/004-printer-unavailable.md`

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

- `037-011-ticketing-and-printing`
- `006-002-dummy-integrations`
- `007-002-dummy-integrations`

### Enables

- `039-012-station-ui`
- `044-012-station-ui`

## Expected Outcome

A printer adapter emitting a neutral payload, a durable reprint queue, and printer health on the strip.

## Test Expectations

**A preview-versus-print equality test**; a reprint identity test; **fault the printer, complete a batch, assert completion and posting both succeed**; a queue-survives-restart test. Evidence `STEP-27-ticket.png`, `-printer-api.png`.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Printer language stays unchosen because the real printer is unspecified — picking ZPL now would be inventing a requirement. The mildest of the four device failures, because the output is recoverable from an immutable record at any time.
