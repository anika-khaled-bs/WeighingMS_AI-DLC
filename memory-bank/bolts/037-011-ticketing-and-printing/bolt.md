---
id: 037-011-ticketing-and-printing
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 002-configurable-layout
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
  - 036-011-ticketing-and-printing
enables_bolts:
  - 038-011-ticketing-and-printing
requires_units: []
blocks: false
wave: 5
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 037-011-ticketing-and-printing

## Overview

Field selection, order, labels, dimensions, barcode symbology and payload expression all loaded from configuration, validated at load.

**Unit**: `011-ticketing-and-printing` · **Wave 5** · 1 story

## Objective

Make ticket layout configuration rather than code.

## Stories Included

- **`002-configurable-layout`** — `011-ticketing-and-printing/stories/002-configurable-layout.md`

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

- `036-011-ticketing-and-printing`

### Enables

- `038-011-ticketing-and-printing`

## Expected Outcome

Field selection, order, labels, dimensions, barcode symbology and payload expression all loaded from configuration, validated at load.

## Test Expectations

A golden-file render under the default configuration; **a test that changing configuration changes output with no code change**; an invalid-configuration test failing at load; a translation test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**The barcode payload is undecided** — the prototype's barcode encodes nothing, being 52 bars from a linear-congruential generator. Making the payload a configured expression means answering the question later is a config change, which is also exactly what NFR-14 asks for. That is why the open item does not block this bolt.
