---
stage: model
bolt: 023-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Static Model: batch selection

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| S-1 | Scan and touch converge on **one** operation | Divergent paths would let the two drift |
| S-2 | The input method is **recorded** | The first question asked after a wrong-batch incident |
| S-3 | Eligibility is re-checked at selection, not read from the render | A stale view must not authorise |
| S-4 | Switching while a batch is active is refused | Silent switching abandons gathered state with no record |
