---
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T16:37:35Z
last_updated: 2026-12-21T17:35:00Z
---

# Construction Log: 001-weighing-kernel

## Original Plan

**From Inception**: 3 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)

| Bolt ID | Stories | Type |
|---------|---------|------|
| `001-001-weighing-kernel` | `001-exact-decimal-quantity`, `002-unit-and-precision` | DDD |
| `002-001-weighing-kernel` | `003-tolerance-zone-evaluation` | DDD |
| `003-001-weighing-kernel` | `004-scale-selection-rule`, `005-remaining-and-surplus` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning yet* | — | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `001-001-weighing-kernel` | 2 | ✅ completed | - |
| `002-001-weighing-kernel` | 1 | [ ] planned | - |
| `003-001-weighing-kernel` | 2 | [ ] planned | - |

## Execution History

| Date | Bolt | Event | Details |
|------|------|-------|---------|
| 2026-12-21T16:37:35Z | `001-001-weighing-kernel` | **started** | Stage 1 of 5: Domain Model |
| 2026-12-21T16:46:00Z | `001-001-weighing-kernel` | **stage-complete** | model → design (Checkpoint 5 approved, `APPROVE PLAN`) |
| 2026-12-21T16:52:00Z | `001-001-weighing-kernel` | **stage-complete** | design → adr (approved, `APPROVE PLAN`) |
| 2026-12-21T17:02:00Z | `001-001-weighing-kernel` | **stage-complete** | adr → implement (ADR-1 and ADR-2 accepted) |
| 2026-12-21T17:18:00Z | `001-001-weighing-kernel` | **stage-complete** | implement → test (typecheck and lint clean; 15/15 invariant smoke checks pass) |
| 2026-12-21T17:35:00Z | `001-001-weighing-kernel` | **completed** | All 5 stages done. 72/72 tests, lint + typecheck + build clean. **2 defects found and fixed by the tests** — see `ddd-03-test-report.md` |

## Execution Summary

| Metric | Value |
|--------|-------|
| Original bolts planned | 3 |
| Current bolt count | 3 |
| Bolts completed | 1 |
| Bolts in progress | 0 |
| Bolts remaining | 2 |
| Replanning events | 0 |

## Notes

First unit into Construction, and deliberately so. The whole unit exists to satisfy **NFR-16** — quantities
must be exact decimals and floating point is prohibited — and all 44 later bolts inherit the `Quantity` type
this unit defines. A wrong representation here is the one mistake that cannot be fixed cheaply later, so the
kernel is proven in isolation before any consumer exists.

The unit is a **pure library**: no I/O, no network, no persistence of its own. That is what makes it Wave 1
and what makes its tests cheap to run.
