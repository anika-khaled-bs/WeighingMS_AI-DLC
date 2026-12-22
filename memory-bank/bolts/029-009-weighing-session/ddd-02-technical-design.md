---
stage: design
bolt: 029-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Technical Design: target and still-to-weigh

The `WeighView` projection carries live value, zone, remaining, surplus, band
bounds and blockers — everything the UI needs, with nothing left for it to compute
(boundary B5).
