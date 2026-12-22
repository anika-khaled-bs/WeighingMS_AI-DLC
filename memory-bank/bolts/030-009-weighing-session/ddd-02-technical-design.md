---
stage: design
bolt: 030-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Technical Design: confirmation gating and the immutable record

Blockers are collected in full rather than short-circuited, so the UI can list
everything outstanding.

The record and its audit event commit in **one transaction**: an unaudited
confirmation must not be reported as confirmed.

Immutability is enforced by triggers — see **ADR-7** for the one narrow exception
and why it is bounded.
