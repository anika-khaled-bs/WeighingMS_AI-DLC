---
stage: model
bolt: 003-001-weighing-kernel
created: 2026-12-22T15:40:00Z
---

## Static Model: scale selection and weighing arithmetic

Stories `004-scale-selection-rule` and `005-remaining-and-surplus`.

### Value Objects

- **`ScaleCapability`**: `{ scaleId, label, capacity: Quantity, resolution: Quantity }`
  - `capacity` is **physical instrument capacity**, not the progress bar's axis
    maximum (Finding 10.5). Keeping the two names distinct in code is the whole
    mitigation; conflated, Yellow RGB's ±0.5 g band vanishes from the bar.
- **`ScaleSelection`**: a result — a chosen scale, or an explicit named failure.
  Never a nearest guess.
- **`SurplusConvention`**: `above-target` | `above-tolerance-max`. The Step 24 open
  item, modelled as data so the decision is a value rather than a rewrite.

### Domain Services

- **`selectScale(target, tare, registry)`** — D-04: smallest capacity covering
  **gross** load, deterministic tie-break.
- **`remaining(target, current)`** — clamped at zero.
- **`surplus(current, band, convention)`** — confined to one function.
- **`isOverTolerance(current, band)`** — convention-independent.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| S-1 | Selection tests **gross** load, `target + tare` | The D-03 drum is 1.850 kg against a 24.000 kg target. Target alone would pick an overloaded scale |
| S-2 | Capacity bound is inclusive | Exactly at capacity fits |
| S-3 | Selection is **total and deterministic** | Empty registry and no-fit both yield named failures; ties break on a stable key so the scale badge cannot flicker |
| S-4 | Selection ignores calibration | FR-14 blocking is unit 004's concern. Conflating them would silently fall back to a less suitable instrument |
| S-5 | `remaining` clamps at zero | Prototype line 747, authoritative behaviour |
| S-6 | Surplus is computed in **one place** | So the Step 24 decision is a one-line change |
| S-7 | *Whether* there is an overshoot is independent of *how it is measured* | Both conventions agree on the former; separating them keeps bolt 032 unblocked |

### Open question

**The surplus convention.** Carried, not decided — see the Stage 3 note.
