---
stage: model
bolt: 002-001-weighing-kernel
created: 2026-12-22T15:00:00Z
---

## Static Model: tolerance evaluation

Scope is story `003-tolerance-zone-evaluation`. Small by design: this one function is
the product's core safety rule, and it is cheaper to prove in isolation than to debug
through a UI.

### Entities

**None.** Pure evaluation over values.

### Value Objects

- **`ToleranceZone`**: closed enumeration — `over` · `ok` · `near` · `under`.
  - Ordered by severity for display, but **not** comparable as a magnitude.
  - `near` is a **presentation cue only** and must never gate a control.

- **`ToleranceBand`**: `{ target: Quantity<U>, tolerance: Quantity<U> }`
  - Derived bounds: `min = target − tolerance`, `max = target + tolerance`.
  - **Both bounds inclusive.** A reading exactly at `target + tolerance` is `ok`.
  - Tolerance is **data on the component**, never a percentage derived from target:
    the seed tolerances are not a consistent fraction (0.48% vs 0.53%).

### Aggregates · Domain Events · Repositories

**None.** No state, no I/O.

### Domain Services

- **`evaluateZone(reading, band)`** → `ToleranceZone`. Pure, total, unit-safe.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| T-1 | Both band bounds are **inclusive** | `target + tol` exactly is acceptable; a naive `>=` ordering would reject it |
| T-2 | Evaluation order is `over` → `ok` → `near` → `under` | The bands overlap at the edges; order disambiguates |
| T-3 | Evaluated on the **unrounded** value | I-4. `94.549 g` displays as `94.5` but is outside a `94.0 ± 0.5` band — display must never decide a verdict |
| T-4 | `near` never affects a control's enabled state | Finding 4.2. It has no business-rule source and must not acquire gating power by accident |
| T-5 | Total over all inputs, including negative and zero tolerance | A zero tolerance degenerates cleanly: only an exact match is `ok` |

### Ubiquitous Language

- **Tolerance**: permitted deviation either side of target. A `Quantity`.
- **Band**: the inclusive interval `[target − tolerance, target + tolerance]`.
- **Zone**: which region a reading falls in.
- **Within tolerance**: zone is `ok`. The only zone that permits confirmation.

### Open question

**None.** The four-zone rule comes from the prototype's `zone()` (lines 729–735),
which is BEHAVIOUR and therefore authoritative. The `near` threshold of
`target × 0.9` has no source in the brief and is carried as presentation-only — a
known gap recorded at Checkpoint 2, not a decision to make here.
