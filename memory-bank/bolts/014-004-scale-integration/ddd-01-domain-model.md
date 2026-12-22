---
stage: model
bolt: 014-004-scale-integration
created: 2026-12-22T18:00:00Z
---

## Static Model: tare and re-tare

### Domain Services

- **`tare(scaleId, operatorId, isRetare)`** — zero the net reading, audited.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| T-1 | Tare is refused on a **moving** reading | Taring a moving value bakes the movement into the tare |
| T-2 | Tare is refused on a **disconnected** scale | Nothing to zero against |
| T-3 | A **re-tare** is audited distinctly from a first tare | It changes what was measured mid-component |
