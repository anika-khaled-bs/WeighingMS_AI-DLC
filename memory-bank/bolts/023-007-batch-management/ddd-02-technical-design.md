---
stage: design
bolt: 023-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Technical Design: selection

One `select(batchId, operatorId, input)` operation. The only difference between the
two input paths is the recorded `input` value — which is the point.
