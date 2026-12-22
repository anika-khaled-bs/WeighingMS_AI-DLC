---
stage: design
bolt: 024-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Technical Design: batch context

`active_batch` is a single-row table (`CHECK (id = 1)`) — a station weighs one batch
at a time, and the constraint says so rather than relying on convention.

`reconcileActive()` closes **ADR-3 open risk #1**. A refresh replaces, so a batch the
MES withdraws would otherwise vanish from under an operator who is mid-pour. It is
flagged and surfaced instead; the operator keeps a populated header and the audit
records what happened.
