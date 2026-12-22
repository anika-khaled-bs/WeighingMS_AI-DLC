---
stage: design
bolt: 032-009-weighing-session
created: 2026-12-22T23:55:00Z
---

## Technical Design: over-dose response

### D-13 — surplus above the tolerance maximum

`SURPLUS_CONVENTION = 'above-tolerance-max'`. The alternative stays implemented
and tested, so reversing the decision is a constant, not a rewrite.

### What is deliberately absent

**No compensation suggestion.** A-08 is open and is a colourist's decision, not a
software one — rescaling the remaining components changes the ratio of the recipe
and therefore the shade. The station reports the surplus and refuses; it suggests
nothing.

The prototype's compensation table fits a flat +2.6% rescale, but that shape is
inferred from two literals in static markup. Building it would be inventing a
requirement with a quality consequence.
