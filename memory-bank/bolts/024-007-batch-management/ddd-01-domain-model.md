---
stage: model
bolt: 024-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Static Model: batch context

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| C-1 | Context survives a restart | NFR-06; the operator must not lose their place |
| C-2 | A batch withdrawn upstream mid-weighing is **reported, not dropped** | ADR-3 recorded this as an open risk. The work already done is real |
