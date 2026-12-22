---
stage: test
bolt: 010-003-orgatex-integration
created: 2026-12-22T17:35:00Z
---

## Test Report: recipe cache

### Result

| Gate | Result |
|------|--------|
| Tests | **82 passed / 82** in `packages/api` (11 new here) |
| Typecheck · Lint | clean |

### Coverage

| Invariant | Notable |
|---|---|
| **R-1** decimal fidelity | `24.000 kg` survives the **whole chain** — MES JSON, SQLite `TEXT`, `Quantity`, and back out through `format`. Plus a `pragma_table_info` test asserting every quantity column is `TEXT`, so the migration cannot silently drift to `REAL` |
| **R-2** sequence | Asserted against MES order, not alphabetical |
| **R-3** tolerance as data | All five tolerances asserted exactly: `6.0 / 2.0 / 0.5 / 0.120 / 0.048`. No single percentage reproduces that set |
| **R-4** validate-then-cache | Duplicate sequence, empty recipe and zero target each rejected, **and the cache asserted still empty afterwards** |
| **R-5** replace | Covered by the delete-then-insert transaction |
| Identity trap | The id/code mismatch carried through to the cached row |
| NFR-16 at the boundary | A `targetQty` arriving as a JSON number is rejected as `MALFORMED` |

The validate-then-cache assertion is the one worth keeping: it is easy to write
validation that runs *after* the write and leaves a half-populated rail.
