---
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T11:16:26Z
---

# Construction Log: 011-ticketing-and-printing

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 3 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 5

| Bolt ID | Stories | Type |
|---------|---------|------|
| `036-011-ticketing-and-printing` | `001-assemble-ticket` | Simple |
| `037-011-ticketing-and-printing` | `002-configurable-layout` | Simple |
| `038-011-ticketing-and-printing` | `003-print-ticket`, `004-printer-unavailable` | Simple |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `036-011-ticketing-and-printing` | 1 | ✅ completed | - |
| `037-011-ticketing-and-printing` | 1 | ✅ completed | - |
| `038-011-ticketing-and-printing` | 2 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `036-011-ticketing-and-printing` | Simple | Implementation Plan → Implement → Test | 2026-12-22T11:16:26Z |
| `037-011-ticketing-and-printing` | Simple | Implementation Plan → Implement → Test | 2026-12-22T11:16:26Z |
| `038-011-ticketing-and-printing` | Simple | Implementation Plan → Implement → Test | 2026-12-22T11:16:26Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 3/3 |
| Bolts recording a `test` stage | 3/3 |
| Bolts whose `completed` precedes `started` | 0/3 |
| Bolts with reconstructed timestamps | 3/3 |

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

**FR-32**: printing is off the critical path. A batch that is weighed, recorded and posted must
not be called into question by a dead printer, so a failed print queues and says so.

The preview **is** the payload. Rendering the ticket twice — once for the screen, once for the
printer — would allow the operator to approve something different from what prints.

Layout is configuration (NFR-14), so the prototype's ticket design is low-cost to change and was
not treated as a requirement.
