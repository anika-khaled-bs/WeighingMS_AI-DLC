---
stage: model
bolt: 027-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Static Model: lot and container

Stories `003-capture-lot`, `004-identify-container`. FR-08, FR-09.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| L-1 | No component is confirmable without a lot | **Lot capture IS the traceability requirement**; without it a recall is impossible |
| L-2 | **Manual** lot entry is audited; scanned is not | A typed lot can be wrong in ways a scanned one cannot |
| L-3 | A container already in use is **reported**, not reassigned | Silent reassignment misattributes tare |
