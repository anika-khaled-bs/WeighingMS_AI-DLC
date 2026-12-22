---
stage: design
bolt: 034-007-batch-management
created: 2026-12-22T21:10:00Z
---

## Technical Design: batch completion

Sequenced into Wave 4 rather than Wave 3 (**D-10**): completion consumes confirmed
records, which do not exist until bolt 030.

The total normalises grams to kilograms through the kernel's `convert`, which
multiplies by an exact factor rather than dividing (ADR-2), so precision is never
consulted.
