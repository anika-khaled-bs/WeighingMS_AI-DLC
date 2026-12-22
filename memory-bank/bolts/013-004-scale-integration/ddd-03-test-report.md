---
stage: test
bolt: 013-004-scale-integration
created: 2026-12-22T18:30:00Z
---

## Test Report: live weight stream

### Result

| Gate | Result |
|------|--------|
| Tests | **136 passed / 136** in `packages/api` |
| Typecheck · Lint | clean |

### The NFR-01 measurement

Asserted against the **real dummy over a real socket**: transport lag at the 95th
percentile is **<= 100 ms**, which is the half of the 200 ms budget this leg is
allowed.

**This does not prove NFR-01 is met.** It proves transport is not the reason it
would be missed. The render half is owed by bolt `043`, and at 20 Hz a naive
re-render of the whole view will spend the rest. Recorded in ADR-4 so that bolt
knows what has already been spent.

### Coverage

| Invariant | Notable |
|---|---|
| **W-1** | Rate computed from actual receipt timestamps over 25 samples |
| **W-2** | p95 transport lag asserted |
| **W-3** | Every sample asserted to be a decimal string, matched by shape |
| **W-4** | **30 samples collected, `audit.count()` asserted to be 0** |
| **W-5** | Silence detection covered in bolt 016 |
