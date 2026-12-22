---
stage: plan
bolt: 041-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Plan: batch queue view

Story `004-batch-queue-view`. FR-01, FR-02, FR-03, NFR-07.

### Acceptance Criteria

- Every row over HTTP, **zero hard-coded batches**
- Refusals displayed from the server's typed reason
- `QUEUED` batches visibly non-selectable **before** being touched
- Touch targets ≥15 mm
