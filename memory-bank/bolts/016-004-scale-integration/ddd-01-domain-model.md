---
stage: model
bolt: 016-004-scale-integration
created: 2026-12-22T18:00:00Z
---

## Static Model: scale unavailable

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| U-1 | The last value is **discarded**, not retained | The most dangerous failure in the product: a stale number on a large, confident readout is worse than no number, because the operator trusts it |
| U-2 | Confirmation is refused when no reading is available | Fail closed — the station must not permit a record claiming a measurement it does not have |
| U-3 | Unavailability is audited **once**, not per missed sample | |
| U-4 | Recovery needs no restart | |
