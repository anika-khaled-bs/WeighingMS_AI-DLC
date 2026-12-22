---
stage: plan
bolt: 043-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Plan: readout and tolerance band

Stories `006-weigh-readout`, `007-tolerance-band`. FR-15…FR-19, NFR-01, NFR-08.

### Acceptance Criteria

- Live value from **SSE**, not polling
- Lag ≤200 ms end to end at p95
- Band visible for **every** seed component, Yellow RGB being decisive
- Axis uses the per-component maximum, not scale capacity
- Scale unavailable → the readout **clears**
