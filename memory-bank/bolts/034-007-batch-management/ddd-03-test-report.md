---
stage: test
bolt: 034-007-batch-management
created: 2026-12-22T21:10:00Z
---

## Test Report: batch completion

### Result

| Gate | Result |
|------|--------|
| Tests | **262 passed / 262** |

### A wrong expectation, and what it showed

The first version of the total test expected **35.322 kg** — the prototype's figure.
It failed with **35.3904 kg**, and the computed value was right.

35.322 is arithmetically correct *for the prototype's own invented actuals*
(1241.5, 385.4, 94.2, 23.980, 9.621). The dummy lands each pour at
`target + tolerance × 0.4`, giving different actuals and a different total.

This is Rule 5 made concrete: **a hard-coded 35.322 would have looked right in a
screenshot and been wrong about the batch.** The test now asserts the five actuals
individually as well as the total.

### Coverage

Incomplete completion naming four outstanding components; the derived verdict
asserted **false** when one component was overridden.
