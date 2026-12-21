---
id: 002-001-weighing-kernel
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: planned
stories:
  - 003-tolerance-zone-evaluation
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["001-001-weighing-kernel"]
enables_bolts: ["003-001-weighing-kernel", "030-009-weighing-session"]
requires_units: []
blocks: false

wave: 1

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 002-001-weighing-kernel

## Overview

A pure `zone()` function returning `over` / `ok` / `near` / `under`, inclusive at both band edges.

**Unit**: `001-weighing-kernel` · **Wave 1** · 1 story

## Objective

Implement the four-zone tolerance evaluation that decides whether a reading is acceptable.

## Stories Included

- **`003-tolerance-zone-evaluation`** — `001-weighing-kernel/stories/003-tolerance-zone-evaluation.md`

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

- `001-001-weighing-kernel`

### Enables

- `003-001-weighing-kernel`
- `030-009-weighing-session`

## Expected Outcome

A pure `zone()` function returning `over` / `ok` / `near` / `under`, inclusive at both band edges.

## Test Expectations

**The Workbook Step 22 boundary set is the contract**: 93.4 / 93.5 / 94.0 / 94.5 / 94.6 → near / ok / ok / ok / over, swept across all five seed components.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

Small bolt, isolated on purpose. This single function is the product's core safety rule, and it is cheaper to prove here than to debug through a UI. The `near` zone has no business-rule source and must never acquire gating power.
