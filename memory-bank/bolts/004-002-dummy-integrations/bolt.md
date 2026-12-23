---
id: 004-002-dummy-integrations
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: complete
stories:
  - 001-dummy-orgatex-api
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T05:20:00Z'
completed: '2026-12-22T05:38:55Z'
current_stage: null
stages_completed:
  - name: plan
    completed: '2026-12-22T05:20:00Z'
    artifact: implementation-plan.md
  - name: implement
    completed: '2026-12-22T05:35:00Z'
    artifact: implementation-walkthrough.md
  - name: test
    completed: '2026-12-22T05:38:55Z'
    artifact: test-walkthrough.md
requires_bolts: []
enables_bolts:
  - 007-002-dummy-integrations
  - 009-003-orgatex-integration
requires_units: []
blocks: false
wave: 1
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 0
  testing_scope: 2
---

# Bolt: 004-002-dummy-integrations

## Overview

A standalone Fastify service on its own port, serving quantities as strings and storing postings for inspection.

**Unit**: `002-dummy-integrations` · **Wave 1** · 1 story

## Objective

Build the Dummy OrgaTEX service: batch queue, recipes, material masters, and an idempotent consumption endpoint.

## Stories Included

- **`001-dummy-orgatex-api`** — `002-dummy-integrations/stories/001-dummy-orgatex-api.md`

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- ✅ **1. Plan** → `implementation-plan.md`
- ✅ **2. Implement** → `packages/dummies/src/` + `implementation-walkthrough.md`
- ✅ **3. Test** → 20 passing + `test-walkthrough.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

## Dependencies

### Requires

- *None* — executable immediately

### Enables

- `007-002-dummy-integrations`
- `009-003-orgatex-integration`

## Expected Outcome

A standalone Fastify service on its own port, serving quantities as strings and storing postings for inspection.

## Test Expectations

Endpoint contract tests, an idempotency test, and **a repository-wide check that no seed value is hard-coded in station source** — the mechanical guard for Rule 5.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Startable and stoppable independently of the station; that independence is what makes the IR-07 swap demonstrable. Quantities cross the wire as strings because JSON numbers are IEEE-754 doubles.
