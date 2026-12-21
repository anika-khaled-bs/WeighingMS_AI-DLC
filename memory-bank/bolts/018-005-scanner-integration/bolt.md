---
id: 018-005-scanner-integration
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
type: simple-construction-bolt
status: blocked
stories:
  - 003-scanner-unavailable
created: 2026-12-21T10:30:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: ["017-005-scanner-integration", "007-002-dummy-integrations"]
enables_bolts: ["039-012-station-ui", "040-012-station-ui"]
requires_units: []
blocks: true

wave: 2

complexity:
  avg_complexity: 1
  avg_uncertainty: 3
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 018-005-scanner-integration

## Overview

Scanner unavailability on the status strip, touch selection unaffected, verification fallbacks audited, and a defined login path.

**Unit**: `005-scanner-integration` · **Wave 2** · 1 story

## Objective

Implement the agreed scanner-failure degradation policy.

## Stories Included

- **`003-scanner-unavailable`** — `005-scanner-integration/stories/003-scanner-unavailable.md`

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

- `017-005-scanner-integration`
- `007-002-dummy-integrations`

### Enables

- `039-012-station-ui`
- `040-012-station-ui`

## Expected Outcome

Scanner unavailability on the status strip, touch selection unaffected, verification fallbacks audited, and a defined login path.

## Test Expectations

Batch selection completing by touch with the scanner faulted; every verification fallback writing an audit event; recovery without restart; **a login test once the open item is resolved**.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**🚫 BLOCKED — needs a human decision before this bolt starts.** System Context §7 grades scanner failure as *soft* (fall back to touch), but D-05 makes login badge-scan + PIN, so a dead scanner **locks out every operator**. Recommendation: manual credential entry with PIN retained. Also blocks bolt 040.
