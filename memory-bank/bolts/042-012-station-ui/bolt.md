---
id: 042-012-station-ui
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: planned
stories:
  - 005-component-rail
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["041-012-station-ui", "025-008-recipe-and-materials", "031-009-weighing-session"]
enables_bolts: ["043-012-station-ui"]
requires_units: []
blocks: false

wave: 5

complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 3
---

# Bolt: 042-012-station-ui

## Overview

Every component shown with colour, target and state, updating as the batch progresses, with done components inert.

**Unit**: `012-station-ui` · **Wave 5** · 1 story

## Objective

Build the component rail with per-component state.

## Stories Included

- **`005-component-rail`** — `012-station-ui/stories/005-component-rail.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan** (required) → `implementation-plan.md`
- [ ] **2. Implement** (required) → source code + `implementation-walkthrough.md`
- [ ] **3. Test** (required) → tests + `test-walkthrough.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `041-012-station-ui`
- `025-008-recipe-and-materials`
- `031-009-weighing-session`

### Enables

- `043-012-station-ui`

## Expected Outcome

Every component shown with colour, target and state, updating as the batch progresses, with done components inert.

## Test Expectations

Rail rendered from API data for all five components; a state-transition test across a full batch; a touch-a-done-component test asserting no effect; **a colour-swatch test proving colours come from master data, not CSS constants**.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

The operator's sense of progress through the batch, and the backbone of the Step 23 continuous recording. Hard-coded swatch colours would be a Rule 5 violation disguised as styling.
