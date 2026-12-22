---
stage: test
bolt: 001-001-weighing-kernel
created: 2026-12-21T17:35:00Z
---

## Test Report: 001-001-weighing-kernel

### Result

| Gate | Result |
|------|--------|
| Unit tests | **72 passed / 72** |
| Typecheck (`tsc` ×2 projects) | **clean** |
| Lint (`eslint`) | **clean** |
| Build (`tsc` emit) | **clean** |

Command: `pnpm -w run lint && pnpm typecheck && pnpm --filter @weighingms/shared test`

### Coverage by invariant

Every invariant from `ddd-01-domain-model.md` has at least one direct assertion.

| Invariant | Tests | Notes |
|-----------|-------|-------|
| **I-1** no float representation or conversion | 8 | Classic traps plus a control case asserting `0.1 + 0.2 !== 0.3` in plain JS, so the test documents the behaviour it prevents |
| **I-2** exact, order-independent addition | 2 | Seed total `35.3221 kg`, then **all 120 permutations** of the five components asserted to yield one distinct result |
| **I-3** trailing zeros survive | 8 | Derived from the unit's precision, so `24`, `24.0` and `24.000` kg all render `24.000` |
| **I-4** rounding only in `format` | 6 | Includes the case that matters: `94.549 g` displays as `94.5` but compares as outside a `94.0 ± 0.5` band |
| **I-5** conversion round-trips | 11 | Both directions, every seed value |
| **I-6** unit mismatch rejected at compile time | 2 | **Type-level**, verified by `tsc` — see the defect below |
| **I-7** totality | 5 | Negative results, zero, `-0`, and values far beyond any real scale |
| Parsing rejection | 17 | Exponential, hex, comma separator, full-width digits, unit suffix, `NaN`, `Infinity`, over-long input |
| **ADR-1** opaque wrapper | 4 | No `toNumber`/`toFixed`/`round`/`plus`; `Object.keys` is `['unit']`; frozen |
| **ADR-2** scoped configuration | 3 | Hostile global `Decimal.set` cannot perturb kernel arithmetic |

### Two defects found by the tests

Both would have shipped silently. Recorded because the *way* they were caught matters more than the fixes.

#### 1. `toDecimalString` dropped trailing zeros — I-3 / story AC breach

`toFixed()` with no argument returns `24` for `24.000 kg`, because `decimal.js` does not retain trailing
zeros internally. Story `001-exact-decimal-quantity` requires the stored value to be **byte-identical**, so
this was a genuine breach of an acceptance criterion at the persistence boundary.

**Fix**: serialise at `max(unit precision, value's own precision)`. A value carrying more precision than its
unit displays (`94.5494999 g`) serialises in full; one carrying less (`24 kg`) pads to the unit's 3 places.
Both halves of the requirement hold.

**Why it was nearly missed**: `format` re-derives trailing zeros from the unit's precision table, so the
*display* was always correct. Only the stored form was wrong, and only a test asserting on
`toDecimalString` could see it.

#### 2. I-6 did not hold — unit mixing compiled cleanly

The more serious of the two. `Quantity<U>` is **covariant** in `U`, because its only `U`-typed member is a
readonly field. TypeScript therefore widened the inference on `add(grams, kilos)` to `Quantity<'g' | 'kg'>`
and accepted both operands. The central compile-time guarantee of the unit was **absent**.

**Fix**: binary operations take their second operand as `Quantity<NoInfer<U>>`, binding `U` from the first
operand only.

**Why it was nearly missed, twice over**:

1. A runtime test could never have found it — there is no runtime behaviour to observe. Only a type-level
   assertion can.
2. The type-level assertions existed but **were not being compiled**. `tsconfig.json` excludes `**/*.test.ts`
   for the build, so `tsc` never read the `@ts-expect-error` directives and they proved nothing. The defect
   surfaced only after adding `tsconfig.test.json` and wiring `typecheck` to run both projects — at which
   point `tsc` reported three *unused* `@ts-expect-error` directives, which is precisely the signal that the
   errors they expected were not occurring.

An `@ts-expect-error` that no compiler reads is worse than no test at all: it looks like coverage. The
`typecheck` script now runs both projects, and ESLint's parser points at both tsconfigs.

### Deviations from the plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Lint-rule-fires test asserting `no-restricted-syntax` triggers | **Not implemented** | Would require running the ESLint API inside a unit test. The rule is verified by the lint gate passing over code that must not trip it, but there is no positive test proving it fires on a violation. **Carried as a gap** — see below |
| `expect-type` for type-level assertions | `@ts-expect-error` + `tsconfig.test.json` | No extra dependency needed; `tsc` reporting unused directives is a strong enough signal, as defect 2 demonstrates |
| Coverage instrumentation | Not configured | `@vitest/coverage-v8` not installed. The 100% target in `coding-standards.md` is unverified by tooling, though every exported function has at least one test |

### Known gaps

1. **No positive test that the `no-restricted-syntax` rule fires.** `coding-standards.md` calls it "the rule
   that matters most in this codebase", and ADR-1 relies on it as the fourth defence layer. Worth a small
   ESLint-API test in a later bolt.
2. **Coverage is not measured.** Add `@vitest/coverage-v8` and enforce the 100% threshold on
   `quantity.ts`.
3. **NFR-01 is not measured here.** `format` runs per sample at ≥10 Hz and the wrapper allocates per
   operation. ADR-1 records this as a risk to be measured end-to-end in `013-004-scale-integration`, not in
   isolation. Nothing in this bolt proves the budget is met.

### Stories delivered

| Story | Acceptance criteria | Status |
|-------|--------------------|--------|
| `001-exact-decimal-quantity` | 4 of 4 | ✅ including the byte-identical storage criterion, after defect 1 |
| `002-unit-and-precision` | 4 of 4 | ✅ |

### Artifacts

```text
packages/shared/
  package.json          exports map seals internal/
  tsconfig.json         build
  tsconfig.test.json    typechecks tests — load-bearing for I-6
  src/index.ts
  src/quantity.ts       public surface
  src/quantity.test.ts  72 tests
  src/internal/
    decimal-config.ts   scoped Decimal.clone() — ADR-2
    units.ts            precision table and conversion factors, as data
```

Workspace scaffolding also created, since this is the first bolt: `package.json`, `pnpm-workspace.yaml`,
`tsconfig.base.json`, `eslint.config.js`.

`memory-bank/standards/coding-standards.md` amended per ADR-1 — the intersection sketch replaced with the
wrapper form, with the superseded version quoted and the reasoning retained.
