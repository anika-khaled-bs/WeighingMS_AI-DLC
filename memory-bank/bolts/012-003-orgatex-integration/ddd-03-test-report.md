---
stage: test
bolt: 012-003-orgatex-integration
created: 2026-12-22T17:40:00Z
---

## Test Report: sync queue and health

### Result

| Gate | Result |
|------|--------|
| Tests | **82 passed / 82** (15 new here) |
| Typecheck · Lint | clean |

### Coverage

| Invariant | Notable |
|---|---|
| **Q-1** durability | **A real file-backed database, closed and reopened with a non-empty queue.** This is the test that catches an in-memory implementation, and an in-memory one would pass every other test here |
| **Q-2** ordering | Three components queued offline, then drained — asserted to arrive in creation order |
| **Q-4** backoff | An immediate second drain finds nothing due |
| **Q-5** dead-letter | A posting for a non-existent batch is parked on the **first** attempt, not the eighth |
| **Q-6/7/8** health | All four link states asserted, including `never-connected` on a fresh database and `degraded` → `disconnected` as the cache ages past 15 s |
| FR-31 end to end | **The full offline cycle**: fault the MES, weigh all five components, restore, drain — all five arrive |

### Defect found

`sync_entry.state` was `NOT NULL` with no `DEFAULT`, and the insert did not supply
it. Every enqueue failed with a constraint error on the first run. Caught
immediately; the fix is a `DEFAULT 'pending'` in the migration.

Worth noting only because it is the kind of thing an ORM would have papered over by
supplying the field automatically — and papering over it is how a column's intent
gets lost.

### Design note

**Every posting goes through the queue**, including when the MES is up. The
alternative — post directly, fall back to the queue on failure — has two code paths
for one operation, and the rarely-exercised one is the one that matters during an
outage. One path means the offline behaviour is exercised by every happy-path test.

### Unit 003-orgatex-integration is complete

All four bolts: read queue, read recipe, post consumption, sync queue and health.
