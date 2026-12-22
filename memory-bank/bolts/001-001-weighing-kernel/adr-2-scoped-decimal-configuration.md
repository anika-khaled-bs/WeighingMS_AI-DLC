---
bolt: 001-001-weighing-kernel
created: 2026-12-21T16:58:00Z
status: accepted
superseded_by: null
---

# ADR-2: Scope `decimal.js` configuration to a private constructor

## Context

`tech-stack.md` selects `decimal.js` as the mechanism for NFR-16, but says nothing about how it is
*configured* — which is where the residual risk sits.

`decimal.js` carries **global mutable configuration**: `Decimal.set({ precision, rounding, toExpPos, ... })`
changes behaviour for every `Decimal` in the process, retroactively affecting code that was written and
tested against different settings. Two properties matter here:

- **`precision`** — significant digits for operations that can produce more digits than their inputs
  (division, roots). Default 20.
- **`rounding`** — the mode applied when precision is exceeded. Default `ROUND_HALF_UP`.

Three facts make the default arrangement unsafe for this product:

1. **Any consumer can change it.** `packages/shared` is imported by both `api` and `web`. A transitive
   dependency that also uses `decimal.js` could call `Decimal.set` at import time and silently re-configure
   the arithmetic underneath every weighing in the station.
2. **Nothing downstream detects it.** As with ADR-1, a corrupted quantity stays plausible. There is no
   checksum on a weight and no second measurement to disagree with it.
3. **The invariants depend on it.** Stage 1's I-2 (exact, order-independent addition) and I-5 (conversion
   round-trips exactly) hold only under a known precision. Under an unexpectedly low `precision`, a
   `35.3221 kg` sum could lose its final digit and the test suite would not necessarily notice, because the
   test process is configured the same way as the code it tests.

The last point is the awkward one: a global misconfiguration is invisible to tests **precisely because tests
share the global**. A test asserting `0.1 + 0.2 === 0.3` passes under any sane precision, so the usual
float-trap tests would not catch it.

## Decision

**The sealed core creates a private `Decimal` constructor with explicitly pinned configuration, and all
quantity arithmetic uses that constructor rather than the global `Decimal`.**

```text
internal/decimal-config.ts
  → Decimal.clone({ precision: <pinned>, rounding: <pinned>, ... })
  → exported only within packages/shared/internal
```

Concretely:

- Configuration is set via **`Decimal.clone()`**, which `decimal.js` provides for exactly this purpose: it
  returns an independent constructor whose settings cannot be altered by anyone else's `Decimal.set`.
- `precision` and `rounding` are stated **explicitly**, never left to the library default — including where
  the chosen value equals the default. An explicit value that matches the default documents intent; an
  implicit one cannot be distinguished from an oversight.
- The global `Decimal` is **never used** for a quantity, and the global is never mutated by this package.
- A test asserts that mutating the global `Decimal` config does **not** change quantity arithmetic. This is
  the test that proves the isolation is real rather than assumed.

## Rationale

`Decimal.clone()` is the library's own answer to this problem, costs nothing at runtime, and converts a
process-wide shared mutable into a module-private constant. Given that the sealed core from ADR-1 already
exists as the sole construction site, there is exactly one place to apply it — the cost is a few lines.

The alternative that looks adequate — "set the global configuration once at application startup" — fails for a
specific reason worth recording: **`packages/shared` is a library, not an application.** It has no startup. It
is imported by the API process, by the Vite dev server, by the test runner, and by any tooling that touches a
shared type. There is no single entry point that could own the configuration, and several of those contexts
would get whatever the global default happened to be. Enforcing a startup call across all of them is a
convention, and conventions are what this project has repeatedly chosen types and structure over.

The isolation test deserves its own note. Without it, this ADR documents an intention: the code would look
correct whether or not the clone was actually effective, since both arrangements pass ordinary arithmetic
tests. Asserting that a hostile `Decimal.set` cannot perturb a quantity is the only way to demonstrate the
decision holds.

The specific `precision` value is **not fixed by this ADR**, because this bolt implements no operation that
can exceed its inputs' precision — Stage 2 deliberately omitted `multiply` and `divide`. The value is pinned
at implementation with a comment stating why, and the ADR that adds division is where the number must be
justified against real quantities. Pinning a number here to look thorough would be inventing a requirement.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|--------------|
| **Global `Decimal` with library defaults** | Zero code; the common usage | Any consumer or transitive dependency can re-configure the arithmetic of the whole product; invisible to tests because tests share the global | The risk is silent and undetectable downstream — the same reasoning as ADR-1 |
| **Set global config once at application startup** | Simple; one obvious place | `packages/shared` is a library with no startup; imported by API, Vite, test runner and tooling, several of which never run the startup path. Enforcing the call everywhere is a convention | A convention cannot be relied on where a mechanism is available |
| **Pass configuration into each operation** | Fully explicit; no shared state at all | Pollutes every signature in the public surface with a parameter no caller should be thinking about; invites inconsistent values per call site | Pushes a decision outward that should be made once and sealed. Directly at odds with ADR-1's small public surface |
| **Avoid `decimal.js`; use native `BigInt` scaled integers** | No third-party configuration surface at all; exact by construction | Re-implements formatting, parsing and comparison; scale management becomes manual and error-prone; contradicts the approved `tech-stack.md` | Out of scope — the library is an approved stack decision. Worth revisiting only if `decimal.js` proves inadequate |

## Consequences

### Positive

- Quantity arithmetic is **immune to third-party configuration changes**, including from dependencies added
  later that this bolt cannot anticipate.
- Precision and rounding are stated explicitly in one file, so the question *"what rounding does this product
  use?"* has a findable answer rather than a default.
- I-2 and I-5 rest on a pinned configuration rather than an inherited one.
- The isolation test makes the guarantee demonstrable, not merely documented.
- Reuses ADR-1's sealed core, so the two decisions share one mechanism rather than adding a second.

### Negative

- One more file in `internal/`, and a concept (a cloned constructor) a reader must understand before touching
  the core.
- The project now has an opinion about `decimal.js` internals, so a future library upgrade must check that
  `clone()` semantics are unchanged.
- Explicitly pinning values that match the library default looks redundant to a casual reader, and may invite
  a "simplifying" change. The code comment must say *why* it is explicit.

### Risks

- **The pinned `precision` proves wrong when division arrives.** *Mitigation*: no operation in this bolt can
  exceed input precision, so nothing is at risk yet. The ADR introducing `multiply`/`divide` must justify the
  value against real quantities — a 24.000 kg target rescaled by a percentage is the case to reason about.
- **`decimal.js` changes `clone()` behaviour in a future major version.** *Mitigation*: the isolation test
  fails loudly if the clone stops isolating, which is the signal needed at upgrade time.
- **A developer uses the global `Decimal` directly inside the core by habit.** *Mitigation*: the global is not
  imported anywhere in `packages/shared` outside `internal/decimal-config.ts`, which makes the mistake visible
  in review as a new import rather than as a subtle call.

## Related

- **Stories**: `001-exact-decimal-quantity`, `002-unit-and-precision`
- **Requirements**: **NFR-16** (dominant)
- **Invariants**: I-1 (no float), I-2 (exact, order-independent addition), I-5 (conversion round-trips)
- **Standards**: `tech-stack.md` names `decimal.js` but is silent on configuration. Worth promoting this to a
  standard if a second package ever uses `decimal.js` directly — at present the kernel is the only user
- **Previous ADRs**: `ADR-1` (brand by wrapper) — establishes the sealed core this decision relies on
