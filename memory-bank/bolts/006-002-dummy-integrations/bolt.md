---
id: 006-002-dummy-integrations
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 003-dummy-scanner
  - 004-dummy-printer
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T07:37:05Z'
completed: '2026-12-22T07:41:52Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T07:41:52Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T07:41:52Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T07:41:52Z'
    artifact: test-walkthrough.md
requires_bolts: []
enables_bolts:
  - 007-002-dummy-integrations
  - 017-005-scanner-integration
  - 038-011-ticketing-and-printing
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 0
  testing_scope: 2
---

# Bolt: 006-002-dummy-integrations

## Overview

A scanner emitting raw unclassified payloads, and a printer retaining payloads byte-identically for golden-file comparison.

**Unit**: `002-dummy-integrations` · **Wave 1** · 2 stories

## Objective

Build the Dummy Scanner and Dummy Printer.

## Stories Included

- **`003-dummy-scanner`** — `002-dummy-integrations/stories/003-dummy-scanner.md`
- **`004-dummy-printer`** — `002-dummy-integrations/stories/004-dummy-printer.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `src/scanner/`, `src/printer/`
- ✅ **3. Test** → 68 passing + `test-walkthrough.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- *None* — executable immediately

### Enables

- `007-002-dummy-integrations`
- `017-005-scanner-integration`
- `038-011-ticketing-and-printing`

## Expected Outcome

A scanner emitting raw unclassified payloads, and a printer retaining payloads byte-identically for golden-file comparison.

## Test Expectations

Payload delivery intact and unclassified; printer round-trip fidelity; a fault test distinguishing *printer down* from *bad payload*.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The scanner deliberately does **not** classify — that is the station's job, and a classifying dummy would hide the fact that a real scanner returns only a string. **Badge payloads must never be logged.**
