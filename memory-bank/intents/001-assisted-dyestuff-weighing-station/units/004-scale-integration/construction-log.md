---
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T09:41:38Z
---

# Construction Log: 004-scale-integration

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 4 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 2

| Bolt ID | Stories | Type |
|---------|---------|------|
| `013-004-scale-integration` | `001-live-weight-stream` | DDD |
| `014-004-scale-integration` | `002-tare-and-retare` | DDD |
| `015-004-scale-integration` | `003-calibration-block`, `004-scale-capability-registry` | DDD |
| `016-004-scale-integration` | `005-scale-unavailable` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `013-004-scale-integration` | 1 | ✅ completed | - |
| `014-004-scale-integration` | 1 | ✅ completed | - |
| `015-004-scale-integration` | 2 | ✅ completed | - |
| `016-004-scale-integration` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `013-004-scale-integration` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T09:41:38Z |
| `014-004-scale-integration` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T09:41:38Z |
| `015-004-scale-integration` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T09:41:38Z |
| `016-004-scale-integration` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T09:41:38Z |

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

**ADR-4**: SSE, not polling. NFR-01 allows 200 ms of displayed lag at ≥10 Hz, and the polling
interval alone would have spent half the budget before any work happened. The split is roughly
100 ms sampling and transport, 100 ms browser render — the second half was finally measured in
Step 28 at **1 ms p95**.

`blockingReason` fails closed: no reading, or a reading from a different scale, is
`SCALE_DISCONNECTED` rather than "probably fine". Calibration is checked **before** stability,
because an uncalibrated scale that happens to be settled is still unusable and reporting
"unstable" would send the operator to wait instead of to call a technician.

Step 28 and Step 30 both found defects here that no unit test reached: a dead scale left a stale
weight on the readout, and the stream teardown was not scoped to its own connection.
