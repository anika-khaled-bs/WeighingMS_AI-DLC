---
stage: design
bolt: 026-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Technical Design: identity verification

`matchesComponent` from unit 005 does the comparison; this unit supplies the
component and records the outcome. The gate is expressed as a `MaterialGap`, so
confirmation cannot proceed while `NOT_VERIFIED` is present.
