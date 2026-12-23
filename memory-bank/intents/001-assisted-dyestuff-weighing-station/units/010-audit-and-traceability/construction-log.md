---
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T11:02:24Z
---

# Construction Log: 010-audit-and-traceability

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 2 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Waves**: 1, 4

| Bolt ID | Stories | Type |
|---------|---------|------|
| `008-010-audit-and-traceability` | `001-append-audit-events` | DDD |
| `035-010-audit-and-traceability` | `002-assemble-traceability-set`, `003-export-traceability` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `008-010-audit-and-traceability` | 1 | ✅ completed | - |
| `035-010-audit-and-traceability` | 2 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `008-010-audit-and-traceability` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T07:58:28Z |
| `035-010-audit-and-traceability` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T11:02:24Z |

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

**DR-02**: records are immutable once confirmed, and corrections are new records.

Enforced by append-only SQL triggers on `audit_event` and `weighing_record`, not by application
discipline. The database refuses `UPDATE` and `DELETE` outright, which means a future bug cannot
quietly rewrite history — the only way past it is a migration, which is reviewable.

Credentials are never logged, and neither is the weight stream. The first is obvious; the second
matters because a 20 Hz stream would bury everything else and make the audit trail unusable in
exactly the incident where it is needed.
