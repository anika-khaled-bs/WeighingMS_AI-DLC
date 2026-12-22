---
stage: model
bolt: 032-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Static Model: over-dose response

Story `007-over-dose-response`. FR-22.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| O-1 | The over-dose **state** is independent of the surplus **convention** | Both readings agree on *whether*; they differ only on *how much* |
| O-2 | Confirmation is refused while over | |
| O-3 | Recovery re-enables confirmation | |
