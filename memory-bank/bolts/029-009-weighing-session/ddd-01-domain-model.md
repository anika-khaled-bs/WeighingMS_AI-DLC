---
stage: model
bolt: 029-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Static Model: target and still-to-weigh

Stories `001-display-target`, `002-display-still-to-weigh`. FR-16, FR-17.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| V-1 | Target and tolerance travel together | A target without its tolerance is not actionable |
| V-2 | Still-to-weigh **clamps at zero** | A readout showing −2.4 g still to weigh is worse than useless |
| V-3 | No live value means **no value**, not a stale one | The most dangerous failure in the product |
| V-4 | The axis maximum is carried separately from the scale id | Finding 10.5 |
