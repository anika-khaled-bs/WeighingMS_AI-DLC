---
stage: test
bolt: 027-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Test Report: lot and container

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** |

### Coverage

`LOT_CAPTURED_MANUALLY` asserted present for manual entry and **absent** for a scan —
the distinction is the point, and a test that only checked the happy path would miss
it. Plus empty-lot rejection, container normalisation, wrong-container refusal, and
the in-use conflict.
