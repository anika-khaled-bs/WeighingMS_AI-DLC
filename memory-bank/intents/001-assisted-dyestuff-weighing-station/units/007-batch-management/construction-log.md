---
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T11:02:24Z
---

# Construction Log: 007-batch-management

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 4 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Waves**: 3, 4

| Bolt ID | Stories | Type |
|---------|---------|------|
| `022-007-batch-management` | `001-display-batch-queue`, `002-batch-eligibility` | DDD |
| `023-007-batch-management` | `003-select-batch-by-scan`, `004-select-batch-by-touch` | DDD |
| `024-007-batch-management` | `005-batch-context` | DDD |
| `034-007-batch-management` | `006-complete-batch` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `022-007-batch-management` | 2 | ✅ completed | - |
| `023-007-batch-management` | 2 | ✅ completed | - |
| `024-007-batch-management` | 1 | ✅ completed | - |
| `034-007-batch-management` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `022-007-batch-management` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |
| `023-007-batch-management` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |
| `024-007-batch-management` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |
| `034-007-batch-management` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T11:02:24Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 4/4 |
| Bolts recording a `test` stage | 4/4 |
| Bolts whose `completed` precedes `started` | 0/4 |
| Bolts with reconstructed timestamps | 4/4 |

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

**D-06**: a `QUEUED` batch is not selectable. The prototype implies otherwise by highlighting
selectable-looking rows, and that was rejected — releasing a batch is OrgaTEX's decision, not the
station's.

Refusals are typed values, not sentences. The UI translates them (NFR-11), which is why a refused
row can say *why* it is refused before anyone touches it. Discovering unselectability by touching
is a poor interaction at a machine.
