---
stage: model
bolt: 022-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Static Model: batch queue and eligibility

### Value Objects

- **`RefusalReason`**: six typed values. Typed rather than free text so the UI can translate them (NFR-11) and the reason cannot drift between call sites.
- **`QueueEntry`**: a cached batch plus `selectable` and its reason.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| B-1 | Only `RELEASED` and `WEIGHING` are selectable (**D-06**) | BR-03. `WEIGHING` exists solely so NFR-06 is satisfiable |
| B-2 | `QUEUED` batches are **visible but refused** | Hiding work makes the station look idle; the prototype permits selecting them and D-06 rejects that |
| B-3 | Eligibility is decided **server-side** | A client rule is bypassable by anyone with the network tab open (boundary B5) |
| B-4 | Refusal reasons are distinct | "Already complete" and "not released" need different operator actions |
