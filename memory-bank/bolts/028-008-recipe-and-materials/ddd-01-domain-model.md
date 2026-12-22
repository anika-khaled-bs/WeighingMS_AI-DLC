---
stage: model
bolt: 028-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Static Model: tare application

Story `005-apply-tare`. FR-10.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| T-1 | **Both** master and measured tare are recorded | One alone cannot distinguish a wrong container from a drifting scale |
| T-2 | A material discrepancy is flagged before pouring | Usually means the wrong container is on the pan |
| T-3 | Tare arithmetic is exact | 1.850 kg against a 24.000 kg target is 7.7% — a real weighing error, not bookkeeping |
| T-4 | Tare cannot be applied before a container is identified | There is nothing to tare against |
