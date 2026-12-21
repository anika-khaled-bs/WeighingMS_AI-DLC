---
id: 024-007-batch-management
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: planned
stories:
  - 005-batch-context
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["023-007-batch-management"]
enables_bolts: ["025-008-recipe-and-materials", "039-012-station-ui"]
requires_units: []
blocks: false

wave: 3

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 024-007-batch-management

## Overview

Batch id, order, machine and shade available to every view, surviving restart, with an explicit no-batch state.

**Unit**: `007-batch-management` · **Wave 3** · 1 story

## Objective

Persist and project the active batch context shown in the shell.

## Stories Included

- **`005-batch-context`** — `007-batch-management/stories/005-batch-context.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [ ] **1. Domain Model** (required) → `ddd-01-domain-model.md`
- [ ] **2. Technical Design** (required) → `ddd-02-technical-design.md`
- [ ] **3. ADR Analysis** (optional — none anticipated) → `adr-{n}-{slug}.md`
- [ ] **4. Implement** (required) → source code
- [ ] **5. Test** (required) → tests + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- `023-007-batch-management`

### Enables

- `025-008-recipe-and-materials`
- `039-012-station-ui`

## Expected Outcome

Batch id, order, machine and shade available to every view, surviving restart, with an explicit no-batch state.

## Test Expectations

Context asserted present in all three views; a restart test asserting restoration; a no-batch state test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Persisting the active batch pointer on disk is what makes both this and NFR-06 work. Machine and shade matter most — weighing the right recipe for the wrong machine is the error this display prevents.
