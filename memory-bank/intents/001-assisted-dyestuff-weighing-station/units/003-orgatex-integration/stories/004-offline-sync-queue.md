---
id: 004-offline-sync-queue
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-offline-sync-queue

## User Story

**As a** dyehouse operator
**I want** to keep weighing when OrgaTEX is down, with everything sent once it returns
**So that** a network fault in the office does not stop production on the floor

## Requirements

FR-31 · **NFR-03** · A-03 · AC-09 · DR-01

## Acceptance Criteria

- [ ] **Given** OrgaTEX is unreachable, **When** a batch is weighed and completed, **Then** weighing proceeds normally and completes — **no operator-facing degradation beyond an honest status indicator**
- [ ] **Given** completed work while offline, **When** it completes, **Then** a `SYNC_ENTRY` is durably queued per pending posting
- [ ] **Given** the link returns, **When** sync runs, **Then** queued entries are posted **in the order they were created**
- [ ] **Given** a queued entry, **When** the station restarts, **Then** the entry survives — the queue is on disk, not in memory
- [ ] **Given** repeated failures, **When** retrying, **Then** backoff applies and the attempt count and last error are recorded
- [ ] **Given** pending entries, **When** the operator looks at the status strip, **Then** the **pending count is visible**

## UI/UX Impact

The sync indicator and pending count on the status strip (FR-34). This is the honesty requirement: the operator must never believe work is in the MES when it is sitting in a queue.

## API Dependencies

`002-dummy-integrations` story 005 — the OrgaTEX fault switch is how this is demonstrated.

## Test Expectations

- A full offline cycle: fault the dummy, weigh B-24187 end to end, restore, assert every posting arrives
- An ordering test with several queued batches
- **A restart test with a non-empty queue** — the one that catches an in-memory queue
- A backoff test asserting retries are bounded and recorded
- Part of **`STEP-30-failure-tests.md`**

## Technical Notes

- Local SQLite is authoritative for WeighingMS-mastered data (DR-01), which is what makes offline operation correct rather than a degraded mode
- Ordering matters because consumption postings for one batch should not arrive interleaved with another's
- Combined with story 003's idempotency, retry is always safe — that pairing is the design, and neither half works alone
- **Local authentication (unit 006) is required for this to be real.** Offline weighing with cloud login is not offline weighing

## Dependencies

### Requires
- 003-post-actual-consumption, 002/005-seed-scenario-and-fault-injection

### Enables
- The FR-31 demonstration; `012` status strip sync state

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Link returns mid-queue then drops again | Partially drained queue persists; remaining entries retry |
| Queue grows large over a long outage | Bounded with an alert threshold; never silently truncated |
| An entry is permanently rejected | Parked in a dead-letter state and surfaced, not retried forever |
| Clock changes during an outage | Ordering uses a monotonic sequence, not wall-clock time |
| Two stations weighing the same batch offline | Out of scope — flagged as an open question for FCI, not silently resolved |

## Out of Scope

- Conflict resolution between stations
- Syncing anything except consumption postings
