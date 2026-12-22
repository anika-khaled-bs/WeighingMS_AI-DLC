---
stage: model
bolt: 020-006-operator-identity
created: 2026-12-22T19:00:00Z
---

## Static Model: session persistence

Story `002-session-persistence`. NFR-06, NFR-12.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| S-1 | A session survives a restart | NFR-06 requires resuming an interrupted batch, and resume must attribute the work to someone |
| S-2 | An idle session ends automatically | An unattended logged-in terminal means the next person weighs under someone else name |
| S-3 | A restore does **not** re-grant a step-up | Elevation must be re-earned (ADR-5) |
| S-4 | One active session per station | A second login replaces the first, and the handover is audited |
