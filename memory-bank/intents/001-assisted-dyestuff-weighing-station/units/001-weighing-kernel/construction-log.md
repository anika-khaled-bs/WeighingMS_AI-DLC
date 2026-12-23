---
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T07:53:29Z
---

# Construction Log: 001-weighing-kernel

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 3 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 1

| Bolt ID | Stories | Type |
|---------|---------|------|
| `001-001-weighing-kernel` | `001-exact-decimal-quantity`, `002-unit-and-precision` | DDD |
| `002-001-weighing-kernel` | `003-tolerance-zone-evaluation` | DDD |
| `003-001-weighing-kernel` | `004-scale-selection-rule`, `005-remaining-and-surplus` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `001-001-weighing-kernel` | 2 | ✅ completed | - |
| `002-001-weighing-kernel` | 1 | ✅ completed | - |
| `003-001-weighing-kernel` | 2 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `001-001-weighing-kernel` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T05:33:48Z |
| `002-001-weighing-kernel` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T07:51:11Z |
| `003-001-weighing-kernel` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T07:53:29Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 3/3 |
| Bolts recording a `test` stage | 3/3 |
| Bolts whose `completed` precedes `started` | 0/3 |
| Bolts with reconstructed timestamps | 2/3 |

`completed` came from `bolt-complete.cjs` and is real. `started` and the
per-stage times were originally hand-written and invented — they ran backwards in
43 of 45 bolts — so they were rebuilt from evidence only: a bolt cannot start
before it was planned, nor before its predecessor finished, and every stage
finished no later than the bolt did.

Those are **bounds, not measurements**, and the bolts carrying them are marked
`timestamps_reconstructed: true`. The true per-stage times are gone; inventing
replacements would have repeated the mistake that lost them.

## Execution Summary

| Metric | Value |
|--------|-------|
| Original bolts planned | 3 |
| Current bolt count | 3 |
| Bolts completed | 3 |
| Bolts in progress | 0 |
| Bolts remaining | 0 |
| Replanning events | 0 |

## Notes

First unit into Construction, deliberately. The whole unit exists to satisfy **NFR-16** —
quantities must be exact decimals and floating point is prohibited — and all 44 later bolts
inherit the `Quantity` type it defines. A wrong representation here is the one mistake that
cannot be fixed cheaply later, so the kernel was proven in isolation before any consumer existed.

A pure library: no I/O, no network, no persistence. That is what made it Wave 1 and what makes
its tests cheap to run.

Two invariants did not hold as first written. `Quantity<U>` and `ToleranceBand<U>` are both
covariant in `U`, so TypeScript widened `add(grams, kilos)` to `Quantity<'g' | 'kg'>` instead
of rejecting it; `NoInfer<T>` on the second parameter is what actually closes it. The
`@ts-expect-error` assertions proving this were not being compiled at all, because the build
tsconfig excludes test files — `tsconfig.test.json` exists for that reason.
