---
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T07:43:56Z
---

# Construction Log: 002-dummy-integrations

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 4 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 1

| Bolt ID | Stories | Type |
|---------|---------|------|
| `004-002-dummy-integrations` | `001-dummy-orgatex-api` | Simple |
| `005-002-dummy-integrations` | `002-dummy-scale-api` | Simple |
| `006-002-dummy-integrations` | `003-dummy-scanner`, `004-dummy-printer` | Simple |
| `007-002-dummy-integrations` | `005-seed-scenario-and-fault-injection` | Simple |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `004-002-dummy-integrations` | 1 | ✅ completed | - |
| `005-002-dummy-integrations` | 1 | ✅ completed | - |
| `006-002-dummy-integrations` | 2 | ✅ completed | - |
| `007-002-dummy-integrations` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `004-002-dummy-integrations` | Simple | Implementation Plan → Implement → Test | 2026-12-22T05:38:55Z |
| `005-002-dummy-integrations` | Simple | Implementation Plan → Implement → Test | 2026-12-22T07:37:05Z |
| `006-002-dummy-integrations` | Simple | Implementation Plan → Implement → Test | 2026-12-22T07:41:52Z |
| `007-002-dummy-integrations` | Simple | Implementation Plan → Implement → Test | 2026-12-22T07:43:56Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 4/4 |
| Bolts recording a `test` stage | 4/4 |
| Bolts whose `completed` precedes `started` | 0/4 |
| Bolts with reconstructed timestamps | 3/4 |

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
| Original bolts planned | 4 |
| Current bolt count | 4 |
| Bolts completed | 4 |
| Bolts in progress | 0 |
| Bolts remaining | 0 |
| Replanning events | 0 |

## Notes

The dummies are product components, not test doubles (Rule 5 of the lab). They are the reason
Step 30 can inject a fault at a device and observe the station's genuine handling of it, rather
than observing a mock agreeing with itself.

The scale model holds bigint minor units and no timers: `tick(now)` is called by the caller, so
every pour is deterministic and replayable. Deep-copying the seed on load matters for the same
reason — a consumption posting mutating the fixture would make the second run of a demo differ
from the first.

Found later, during Step 30: `stopPour()` existed from the start and **no route exposed it**, so
a scenario could begin a pour and never end it. That made re-tare impossible to demonstrate,
since the pour drives the net reading to its landing point and undoes any tare on the next tick.
