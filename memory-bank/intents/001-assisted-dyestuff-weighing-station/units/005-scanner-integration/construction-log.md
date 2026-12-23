---
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T11:53:59Z
---

# Construction Log: 005-scanner-integration

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 2 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 2

| Bolt ID | Stories | Type |
|---------|---------|------|
| `017-005-scanner-integration` | `001-scan-intake`, `002-scan-classification` | Simple |
| `018-005-scanner-integration` | `003-scanner-unavailable` | Simple |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `017-005-scanner-integration` | 2 | ✅ completed | - |
| `018-005-scanner-integration` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `017-005-scanner-integration` | Simple | Implementation Plan → Implement → Test | 2026-12-22T09:41:38Z |
| `018-005-scanner-integration` | Simple | Implementation Plan → Implement → Test | 2026-12-22T11:53:59Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 2/2 |
| Bolts recording a `test` stage | 2/2 |
| Bolts whose `completed` precedes `started` | 0/2 |
| Bolts with reconstructed timestamps | 2/2 |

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
| Original bolts planned | 2 |
| Current bolt count | 2 |
| Bolts completed | 2 |
| Bolts in progress | 0 |
| Bolts remaining | 0 |
| Replanning events | 0 |

## Notes

Smallest unit by story count and the source of the session's hardest judgement call.

The System Context graded scanner failure as *soft*, while D-05 made login badge-scan + PIN. Those
two together mean a dead consumable locks out every operator and halts production, which fails
NFR-05. **ADR-8** permits manual operator-id entry with the PIN still required, and is explicit
that this is **one factor, not two** — a typed operator id is an identifier, not a secret.

It is bounded deliberately: gated on actual scanner unavailability, three attempts rather than
five, and audited as `degraded: true` so the evidentiary weight of a batch can be assessed later.
