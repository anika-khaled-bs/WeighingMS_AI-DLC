---
stage: test
bolt: 032-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Test Report: over-dose response

### Result

| Gate | Result |
|------|--------|
| Tests | **262 passed / 262** |

### Still open

The surplus **figure** awaits Workbook Step 24. At 96.4 g against 94.0 ± 0.5 the
brief's reading gives **1.9 g** and the prototype's **2.4 g**. The test asserts
`1.9` and names it as the placeholder, so the Step 24 decision changes one constant
and one expectation.

**A-08 compensation is not built.** The prototype's table is static markup fitting a
flat +2.6% rescale inferred from two literals; rescaling a recipe changes the shade,
so it stays FCI's decision.

### Coverage

Over-dose state detected; confirmation refused; recovery to in-tolerance re-enables
it.
