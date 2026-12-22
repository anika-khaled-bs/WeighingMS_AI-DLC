---
stage: test
bolt: 017-005-scanner-integration
created: 2026-12-22T18:30:00Z
---

## Test Report: scan intake and classification

### Result

| Gate | Result |
|------|--------|
| Tests | **136 passed / 136** (20 new) |
| Typecheck · Lint | clean |

### The test that matters

**`matchesComponent` rejects the Blue when the Yellow is active.**

Component `DYE-4471-B` carries code `DYE-1180`; `DYE-4471-Y` carries code
`DYE-4471`. A classifier keyed on the component **id prefix** would see `DYE-4471`
on both and accept the wrong material — a wrong-dye error the operator cannot see,
and precisely what FR-07 exists to prevent.

### Coverage

All twelve seed payload kinds; unrecognised, empty, whitespace and over-long
rejected; case and whitespace normalisation; **wrong-kind rejection naming the
actual kind**; deterministic precedence; an entirely different format set proving
N-3; a type-level assertion for N-1.
