---
stage: design
bolt: 022-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Technical Design: queue and eligibility

The queue projection carries eligibility **and its reason**, so `012-station-ui`
renders the answer rather than recomputing it.

Eligibility is re-checked at selection time, never trusted from the rendered view: a
status that changed between render and touch must not be authorised by the stale
view.
