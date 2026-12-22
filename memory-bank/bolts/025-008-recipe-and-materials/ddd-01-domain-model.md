---
stage: model
bolt: 025-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Static Model: recipe representation

Story `001-load-recipe`. See **ADR-6**.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| R-1 | Tolerance is **absolute data**, never derived | The five seed tolerances are not a consistent fraction of target |
| R-2 | A component with no tolerance is **rejected** | A target without a tolerance is unweighable |
| R-3 | Components are ordered by MES sequence | Process requirement, not display preference |
