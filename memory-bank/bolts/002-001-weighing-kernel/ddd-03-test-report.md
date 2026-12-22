---
stage: test
bolt: 002-001-weighing-kernel
created: 2026-12-22T15:30:00Z
---

## Test Report: tolerance evaluation

### Result

| Gate | Result |
|------|--------|
| Tests | **103 passed / 103** (31 new) |
| Typecheck (both projects) | clean |
| Lint | clean |

### The contract

The Workbook Step 22 boundary set, asserted directly:

```
93.4 → near    93.5 → ok    94.0 → ok    94.5 → ok    94.6 → over
```

and swept across **all five seed components** with explicit per-component values —
a test about decimal exactness has no business computing its own fixtures in
floating point.

### Coverage by invariant

| Invariant | Notable |
|---|---|
| **T-1** inclusive bounds | `target + tol` exactly is `ok`, not `over` — the off-by-one a naive ordering introduces |
| **T-2** evaluation order | Implicit in the sweep; the strict `>` on the upper bound is what makes T-1 hold |
| **T-3** unrounded evaluation | `94.549 g` displays as `94.5` (inside the band) but evaluates `over`. If display fed the check, this would wrongly pass |
| **T-4** `near` never confirms | Asserted across three readings plus `isWithinTolerance` |
| **T-5** totality | Zero tolerance, zero reading, negative reading, far-over reading, and a tolerance wide enough to make `near` unreachable |
| Unit safety | Type-level: a gram reading against a kilogram band must not compile |

### Defect found

**`ToleranceBand<U>` is covariant in `U`, so unit mixing compiled.** `evaluateZone`
inferred `U` from both parameters and widened to `'g' | 'kg'`, letting a gram reading
be evaluated against a kilogram band.

This is the **same defect class as bolt 001's I-6**, and it was caught the same way —
`tsc` reporting an unused `@ts-expect-error`. Worth noting because it means the
pattern recurs for every generic that pairs two unit-carrying values: the fix
(`NoInfer` on the second parameter) now needs applying by default rather than
discovered each time.

The `tsconfig.test.json` wiring added in bolt 001 earned its keep here.

### Scope change

**`times` was added to the kernel's public surface.** ADR-1 left multiply out because
nothing in bolt 001 needed it; the `near` threshold (`target × 0.9`) does. Safe where
`divide` is not: decimal multiplication of two finite decimals is exact and never
consults the configured precision, so I-1 and I-4 are unaffected. Division remains
absent.

The first implementation avoided `times` by shifting the decimal point through string
manipulation — correct but convoluted, with a helper that ignored its own parameter.
Replaced.

### Gaps

- Coverage still not instrumented (`@vitest/coverage-v8` not installed), so the 100%
  target on `tolerance.ts` in `coding-standards.md` is unverified by tooling
