---
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T10:18:22Z
---

# Construction Log: 006-operator-identity

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 3 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 3

| Bolt ID | Stories | Type |
|---------|---------|------|
| `019-006-operator-identity` | `001-operator-login` | DDD |
| `020-006-operator-identity` | `002-session-persistence` | DDD |
| `021-006-operator-identity` | `003-supervisor-step-up`, `004-role-authorisation` | DDD |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `019-006-operator-identity` | 1 | ✅ completed | - |
| `020-006-operator-identity` | 1 | ✅ completed | - |
| `021-006-operator-identity` | 2 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `019-006-operator-identity` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:18:22Z |
| `020-006-operator-identity` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:18:22Z |
| `021-006-operator-identity` | DDD | Domain Model → Technical Design → ADR → Implement → Test | 2026-12-22T10:18:22Z |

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

**NFR-12**: no shared accounts, every weighing attributable to a person.

**ADR-5** keeps authentication local, because NFR-03 requires weighing to continue when the MES
is unreachable — an auth path that needs the network would make offline operation impossible by
construction.

scrypt at N=2¹⁶ with `timingSafeEqual`. `wasteTimeLikeVerification()` exists to close the timing
oracle: without it, an unknown badge returns measurably faster than a known badge with a wrong
PIN, which is a user-enumeration channel. The refusal message is identical for both cases for the
same reason.
