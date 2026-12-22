---
stage: model
bolt: 012-003-orgatex-integration
created: 2026-12-22T17:28:00Z
---

## Static Model: sync queue and integration health

Stories `004-offline-sync-queue`, `005-integration-health`. FR-31, FR-34, NFR-03.

### Entities

- **`SyncEntry`**: identity `seq`. State `pending` → `sent` | `dead`.
  **WeighingMS-mastered** — the station's own record of work it owes the MES, not a
  copy of MES state, so deliberately **not** `cached_`-prefixed.

### Value Objects

- **`LinkState`**: `connected` | `degraded` | `disconnected` | `never-connected`.
  **Four states, not two.**
- **`OrgatexHealth`**: link, last contact, cache age, pending and dead counts, last
  error.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| Q-1 | The queue is **on disk** | An in-memory queue loses a completed batch to a restart — the exact outage scenario it exists for |
| Q-2 | Entries post in **creation order** | One batch's postings must not interleave with another's |
| Q-3 | Ordering uses a monotonic sequence | Must survive a clock change |
| Q-4 | Retries **back off** | A dead MES must not be hammered |
| Q-5 | A `REJECTED` posting is parked **immediately** | Invalid data will never succeed; eight pointless attempts help nobody |
| Q-6 | Cache age is from the last **successful** contact | A failed poll must not make stale data look fresh |
| Q-7 | `degraded` is distinct from `disconnected` | A reachable MES returning errors needs a different response from an absent one |
| Q-8 | `never-connected` is distinct from `disconnected` | No connection was lost, and there is no stale data to warn about |
