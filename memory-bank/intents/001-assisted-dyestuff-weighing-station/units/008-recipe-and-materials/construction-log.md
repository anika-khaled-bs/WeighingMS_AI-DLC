---
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T10:28:44Z
---

# Construction Log: 008-recipe-and-materials

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 4 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 3

| Bolt ID | Stories | Type |
|---------|---------|------|
| `025-008-recipe-and-materials` | `001-load-recipe` | DDD |
| `026-008-recipe-and-materials` | `002-verify-dyestuff-identity` | DDD |
| `027-008-recipe-and-materials` | `003-capture-lot`, `004-identify-container` | DDD |
| `028-008-recipe-and-materials` | `005-apply-tare` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `025-008-recipe-and-materials` | 1 | ✅ completed | - |
| `026-008-recipe-and-materials` | 1 | ✅ completed | - |
| `027-008-recipe-and-materials` | 2 | ✅ completed | - |
| `028-008-recipe-and-materials` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `025-008-recipe-and-materials` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |
| `026-008-recipe-and-materials` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |
| `027-008-recipe-and-materials` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |
| `028-008-recipe-and-materials` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:28:44Z |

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

The unit that enforces "the right dyestuff, from the right lot, in the right container".

The seed deliberately decouples component id from material code: component `DYE-4471-B` carries
code `DYE-1180`, and `DYE-4471-Y` carries code `DYE-4471`. An implementation that matches a scan
against the component id accepts the wrong dyestuff **and passes every naive test**. That trap is
load-bearing and is documented in the E2E harness so it is not "simplified" away later.

A tare-discrepancy check lives here, and is one of three stub helpers I wrote during this project
that typechecked and were wrong — `absGreaterThan` always returned `false`, so the discrepancy
could never fire. Caught by reading the code back, not by a test.
