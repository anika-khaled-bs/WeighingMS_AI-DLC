---
stage: design
bolt: 015-004-scale-integration
created: 2026-12-22T18:02:00Z
---

## Technical Design: calibration and capability registry

The kernel owns the selection rule (D-04); this unit owns the registry and the
routing. That split is what keeps the kernel free of I/O.

Blocking reasons are checked in a deliberate order: calibration **before**
stability, because an uncalibrated scale that happens to be settled is still
unusable, and reporting "unstable" would send the operator to wait rather than to
call a technician.
