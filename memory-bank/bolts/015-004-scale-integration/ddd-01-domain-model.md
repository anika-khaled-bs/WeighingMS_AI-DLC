---
stage: model
bolt: 015-004-scale-integration
created: 2026-12-22T18:00:00Z
---

## Static Model: calibration and capability registry

### Value Objects

- **`ScaleSpec`**: id, label, **capacity**, resolution, unit. Capacity is the
  instrument limit — **not** the progress bar axis maximum (Finding 10.5).
- **`WeighingBlock`**: four distinct kinds — disconnected, uncalibrated, unstable,
  over-range.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| C-1 | An uncalibrated scale **blocks weighing** | FR-14. No record may claim an accuracy the instrument cannot support |
| C-2 | Uncalibrated is distinct from disconnected | One calls a technician, the other checks a cable |
| C-3 | Routing applies the **kernel rule** to the loaded registry | The kernel owns the rule, this owns the registry |
| C-4 | A device that cannot report calibration is treated as **blocking** | Fail closed |
