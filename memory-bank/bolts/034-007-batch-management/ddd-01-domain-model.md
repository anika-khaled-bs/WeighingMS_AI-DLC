---
stage: model
bolt: 034-007-batch-management
created: 2026-12-22T21:10:00Z
---

## Static Model: batch completion

Story `006-complete-batch`. FR-25, FR-26.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| B-1 | Completion is refused while components remain, **naming them** | |
| B-2 | The total is **computed**, never asserted | |
| B-3 | The verdict is **derived** | An overridden component makes it false |
