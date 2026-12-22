---
stage: model
bolt: 032-009-weighing-session
created: 2026-12-22T23:55:00Z
---

## Static Model: over-dose response

Story `007-over-dose-response`. FR-22, **D-13**.

### Value Objects

- **`SurplusConvention`**: `above-target` | `above-tolerance-max`. Modelled as
  data rather than hard-coded, which is what made the decision reversible.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| O-1 | The over-dose **state** is independent of the surplus **convention** | Both readings agree on *whether*; they differ only on *how much*. This separation is why bolts 030-031 were never blocked |
| O-2 | Confirmation is refused while over | |
| O-3 | Recovery re-enables confirmation | |
| O-4 | Surplus is computed in **one place** | So D-13 was a one-constant change |
| O-5 | The station **suggests no compensation** | A-08 is open; rescaling changes the shade |
