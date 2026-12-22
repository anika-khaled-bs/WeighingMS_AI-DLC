---
stage: design
bolt: 028-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Technical Design: tare

The discrepancy threshold is **configuration** (2% of master): the acceptable
variance depends on container type and FCI has not specified it. 2% of a 1.850 kg
drum is 37 g — enough to catch the wrong container, loose enough to ignore residue.

Comparison uses the kernel throughout. The kernel has no `abs`, so the absolute
difference is expressed as a subtraction from zero, which is exact.

**Note on the brief/prototype conflict**: the brief specifies container tare; the
prototype carries a `tare` field its readout never subtracts. The brief governs,
settled at Checkpoint 2.
