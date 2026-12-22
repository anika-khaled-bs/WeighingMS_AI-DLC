---
stage: test
bolt: 037-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Test Report: configurable layout

### Result

| Gate | Result |
|------|--------|
| Tests | **287 passed / 287** |

### The NFR-14 test

A second layout with German labels and different columns produces **different
output with no code change** — the actual requirement, rather than a test that the
default renders.

### Coverage

Invalid width, unknown field source, over-wide columns and an unknown barcode
template field each rejected **at load**; a richer `{batchId}|{orderId}|{machine}`
payload built from configuration alone; externalised strings.
