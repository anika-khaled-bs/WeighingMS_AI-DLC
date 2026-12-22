---
stage: plan
bolt: 037-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Implementation Plan: configurable layout

Story `002-configurable-layout`. NFR-14, NFR-11.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| L-1 | Fields, order, labels and dimensions are **configuration** | FCI will change this label; it must not be a release |
| L-2 | The barcode payload is a **template** | What it should encode is undecided |
| L-3 | An invalid layout is rejected at **load** | A layout error at print time is a production stoppage |
| L-4 | Operator-facing strings are externalised | NFR-11 |
