---
stage: model
bolt: 035-010-audit-and-traceability
created: 2026-12-22T21:10:00Z
---

## Static Model: traceability set and export

Stories `002-assemble-traceability-set`, `003-export-traceability`. FR-29.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| T-1 | The set answers **which batches did a lot enter** | The question it exists for |
| T-2 | Audit events are included, not only records | Quits and failed verifications are the near-misses |
| T-3 | A partial set is **returned, marked incomplete** | An auditor asking about a half-finished batch needs an answer |
| T-4 | Quantities export as **strings** | A JSON number would destroy a value that survived the database |
| T-5 | The export is **audited** | It leaves the station and may be forwarded on |
