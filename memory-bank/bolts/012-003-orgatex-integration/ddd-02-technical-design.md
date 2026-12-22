---
stage: design
bolt: 012-003-orgatex-integration
created: 2026-12-22T17:30:00Z
---

## Technical Design: sync queue and health

### Data Model

`sync_entry` (migration 3), WeighingMS-mastered. `actual_qty` is `TEXT`. Indexed on
`(state, next_attempt_at, seq)` so draining is a single ordered scan.

### Retry Policy

Exponential backoff from 1 s, capped at 5 minutes, 8 attempts before `dead`. A
`REJECTED` failure skips straight to `dead` — retrying invalid data loops forever.

Dead entries are **parked and surfaced**, never discarded. A posting the MES refuses
is a problem for a human, not something to drop.

### Health

Four link states. The thresholds are deliberate: a failure within 15 s of good data
is `degraded`, beyond that `disconnected`. A single blip should not make the strip
claim the MES is gone.

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-31 / NFR-03 | Durable queue, ordered retry, backoff |
| FR-34 | Four-state health with cache age and pending count |
| DR-01 | The local record is authoritative; sync state is separate from it |
