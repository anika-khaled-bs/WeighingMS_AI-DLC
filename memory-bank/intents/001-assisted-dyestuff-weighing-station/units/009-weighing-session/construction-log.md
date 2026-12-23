---
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T13:01:49Z
---

# Construction Log: 009-weighing-session

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 5 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 4

| Bolt ID | Stories | Type |
|---------|---------|------|
| `029-009-weighing-session` | `001-display-target`, `002-display-still-to-weigh` | DDD |
| `030-009-weighing-session` | `003-confirm-within-tolerance`, `004-record-confirmed-weighing` | DDD |
| `031-009-weighing-session` | `005-component-progression`, `006-quit-active-component` | DDD |
| `032-009-weighing-session` | `007-over-dose-response` | DDD |
| `033-009-weighing-session` | `008-supervisor-override` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `029-009-weighing-session` | 2 | ✅ completed | - |
| `030-009-weighing-session` | 2 | ✅ completed | - |
| `031-009-weighing-session` | 2 | ✅ completed | - |
| `032-009-weighing-session` | 1 | ✅ completed | - |
| `033-009-weighing-session` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `029-009-weighing-session` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T11:02:24Z |
| `030-009-weighing-session` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T11:02:24Z |
| `031-009-weighing-session` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T11:02:24Z |
| `032-009-weighing-session` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T13:01:49Z |
| `033-009-weighing-session` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T11:02:24Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 5/5 |
| Bolts recording a `test` stage | 5/5 |
| Bolts whose `completed` precedes `started` | 0/5 |
| Bolts with reconstructed timestamps | 5/5 |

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
| Original bolts planned | 5 |
| Current bolt count | 5 |
| Bolts completed | 5 |
| Bolts in progress | 0 |
| Bolts remaining | 0 |
| Replanning events | 0 |

## Notes

The unit that owns what the operator is actually doing, and the largest by story count.

The server owns the active component. There is no client-side `activeIdx`, which is what makes
Boundary B5 true rather than aspirational — the browser cannot advance the recipe even if it
wanted to.

**D-13** was decided here: surplus is `actual − (target + tol)`, following the brief over the
prototype, which uses `actual − target` and therefore reports a surplus on readings that are
comfortably *inside* tolerance.

Story 006 draws the line the prototype cannot: re-tare keeps the component and its verification,
lot and container; quit discards all four. The prototype binds both buttons to one `reset()` and
so cannot distinguish them. Abandoning a whole **batch** is explicitly out of scope — "not
specified; not invented here".
