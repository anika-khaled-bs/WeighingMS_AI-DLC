---
stage: test
bolt: 025-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Test Report: recipe representation

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** |

### The test that defends ADR-6

All five tolerances asserted exactly: `6.0 / 2.0 / 0.5 / 0.120 / 0.048`. **No single
percentage reproduces that set**, so a future "simplification" to a derived
percentage fails the suite rather than passing review — which matters, because four
of the five would still look right.
