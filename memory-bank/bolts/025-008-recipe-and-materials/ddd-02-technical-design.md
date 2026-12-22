---
stage: design
bolt: 025-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Technical Design: recipe representation

Implemented in bolt 010 (`recipe-cache.ts`). This bolt supplies the **decision** —
ADR-6 — and the domain-layer access through `MaterialsService.componentsFor`.

Tolerance as absolute data is what keeps multiplication out of the core safety rule:
band bounds are one addition and one subtraction, both exact.
