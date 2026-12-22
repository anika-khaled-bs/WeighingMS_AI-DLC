---
stage: plan
bolt: 036-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Implementation Plan: ticket assembly

Story `001-assemble-ticket`. FR-27, DR-02.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| K-1 | The ticket reports the **recorded** verdict | An override-confirmed record is out of tolerance; recomputing would print a contradiction, or a falsehood against a tolerance since changed (ADR-7) |
| K-2 | The overall verdict is **derived** | An overridden component makes "ALL WITHIN TOLERANCE" a lie on a document that travels with the goods |
| K-3 | Only confirmed records feed the ticket | A quit component contributes nothing |
| K-4 | Quantities come from the record at full precision | |
