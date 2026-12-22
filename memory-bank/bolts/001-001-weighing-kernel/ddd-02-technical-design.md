---
stage: design
bolt: 001-001-weighing-kernel
created: 2026-12-21T16:48:00Z
---

## Technical Design: 001-weighing-kernel

Transforms the Stage 1 model into a technical plan. Scope remains the two stories in this bolt.

> Several headings in the standard design template — API contracts, persistence schema, integrations — are
> **not applicable** to a pure library. Recorded as such rather than filled with speculative design.

---

### Architecture Pattern

**A pure functional library module, with a sealed value type.** No layering, no dependency injection, no
framework.

The pattern is chosen by what the unit *is*, not by preference: it has no I/O, no state and no collaborators,
so every alternative would add indirection without buying a seam. The one structural decision that matters is
**sealing** — the `Quantity` type must be impossible to construct or manipulate except through the approved
operations, because NFR-16 is only as strong as its weakest construction path.

Rejected, with reasons:

| Alternative | Why not |
|---|---|
| Hexagonal / ports and adapters | There is nothing to adapt. Ports exist to invert I/O dependencies; this unit has none |
| Class-based `Quantity` with methods | Viable, but invites inheritance and mutable state. The sealed-type approach gives the same ergonomics with a narrower surface |
| Re-export `decimal.js` directly with a type alias | **The failure mode this unit exists to prevent.** A bare `Decimal` carries none of the Stage 1 invariants, and every `Decimal` method becomes public API — including rounding methods that would breach I-4 |

---

### Layer Structure

Standard four-layer diagrams do not describe this unit. Its actual structure is two concentric rings:

```text
┌─────────────────────────────────────────────┐
│  Public surface (packages/shared/quantity)  │
│  Quantity · Unit · arithmetic · convert ·   │
│  format · parse                             │
├─────────────────────────────────────────────┤
│  Sealed core                                │
│  Decimal construction, brand application,   │
│  precision table, conversion factors        │
│  ── not exported, not reachable ──          │
└─────────────────────────────────────────────┘
```

| Ring | Responsibility |
|------|----------------|
| **Public surface** | The complete set of operations any consumer may perform on a quantity. Total, pure, unit-safe |
| **Sealed core** | The only place a `Quantity` comes into existence, and the only place the raw `Decimal` type is named |

**The boundary is the design.** Everything else here follows from keeping the core unreachable.

---

### Module Layout

Per `coding-standards.md`, which already fixes the location:

```text
packages/shared/
  quantity.ts          # public surface — the only import consumers use
  quantity.test.ts     # invariants I-1 … I-7
  internal/
    decimal-config.ts  # sealed decimal.js configuration
    units.ts           # Unit enum, precision table, conversion factors
```

`units.ts` holds the precision table and conversion factors as **data**, per Stage 1 — so adding a third unit
is a data change, not a release.

Nothing in `internal/` is re-exported from the package root. That is enforced by the package's export map, not
by convention, so a consumer reaching past the surface fails to resolve rather than succeeding quietly.

---

### API Design

**Not applicable** — no HTTP surface. This unit is imported, not called over a network.

Its *programmatic* contract, which is the thing consumers actually depend on:

| Operation | Signature shape | Notes |
|-----------|-----------------|-------|
| `quantity(amount, unit)` | `(string, Unit) → Quantity` | Construction from a decimal **string**. Deliberately not from `number` — see Security |
| `add` / `subtract` | `(Quantity, Quantity) → Quantity` | Units must match; mismatch is a **compile** error |
| `compare` | `(Quantity, Quantity) → -1 \| 0 \| 1` | Units must match. No `<` or `>` operators anywhere |
| `isZero` / `isNegative` | `(Quantity) → boolean` | Total; negative is a valid state, not an error |
| `convert` | `(Quantity, Unit) → Quantity` | Exact, reversible |
| `format` | `(Quantity) → string` | **The only rounding in the product** |
| `parse` / `tryParse` | `(string, Unit) → Quantity` / `Result<Quantity>` | Rejects lossy input rather than truncating |

Two absences are intentional. **No `multiply` or `divide`** in this bolt: division needs an explicit precision
and rounding mode at the call site, and nothing in these two stories requires it. **No `toNumber`** — it would
be a one-call escape hatch out of NFR-16, and anything needing it is doing something this unit should not
enable.

---

### Data Model

**No persistence in this unit.** For the units that do persist quantities (009, 010), the design constrains
them to:

| Aspect | Rule | Why |
|--------|------|-----|
| Column type | **`TEXT`**, never `REAL` | SQLite's `REAL` is IEEE-754 and would undo every invariant at the first write |
| Serialisation | Decimal **string**, via `format` at full precision | Preserves trailing zeros (I-3) |
| Access | Raw SQL, **no ORM** | An ORM maps a decimal column to a JavaScript `number`, silently reintroducing floating point. Per `tech-stack.md` these are one decision, not four |
| Wire format | Decimal **string**, never a JSON number | JSON numbers are IEEE-754 doubles — a value that survived the database would be destroyed in transit |

---

### Security Design

Not a security-sensitive unit in the usual sense — no credentials, no authorisation, no external input from
an untrusted party. Two concerns are nonetheless real:

| Concern | Approach |
|---------|----------|
| **Untrusted input at `parse`** | Parse is a boundary: scanned payloads and API responses reach it as strings. It must reject malformed, over-long and non-numeric input explicitly rather than coercing. **No `parseFloat`, `Number()` or unary `+`** — the three forms banned by `no-restricted-syntax`, and the exact spot NFR-16 is most often lost, because the wire format is text and the lazy conversion is one character long |
| **Integrity of recorded quantities** | A defect here silently corrupts every traceability record and every MES posting, with no symptom at the point of failure. The mitigation is the sealed core plus 100% test coverage, not runtime validation — there is nothing downstream that could detect the error |

Not a concern: logging. This unit does not log, which matters because its values are weight-stream samples at
10 Hz, and `coding-standards.md` prohibits logging the stream.

---

### NFR Implementation

| Requirement | Design approach |
|-------------|-----------------|
| **NFR-16** — fixed-point decimal, floating point prohibited | Four mechanisms, layered so no single lapse defeats the constraint: (1) the **branded type** makes a raw `number` fail to compile; (2) the **sealed core** means a `Quantity` cannot be constructed any other way; (3) **no `toNumber`** removes the escape hatch; (4) the **`no-restricted-syntax` lint rule** catches `parseFloat`/`Number()`/unary `+`, with its own test proving the rule fires |
| **FR-13** — unit and precision per component | Precision is a property of `Unit`, held in a data table. `format` is the sole consumer, so precision cannot be applied inconsistently by different call sites |
| **NFR-01** — ≤200 ms display lag | This unit is on the hot path: `format` runs per sample at ≥10 Hz. Operations must be allocation-light and free of synchronous surprises. No measurement is attributed to this unit in isolation — the budget is measured end-to-end in bolt `013` — but the design must not be the reason it is missed |
| **NFR-11** — externalised operator-facing text | The decimal separator is a locale concern. `format` takes it from configuration rather than hard-coding `.`, so a future locale is not a code change. English build uses `.` |

---

### Testing Strategy

Target is **100% coverage on `quantity.ts`** per `coding-standards.md`, which is realistic here because the
unit is pure and total.

| Invariant | Test |
|-----------|------|
| I-1 no float | Classic traps: `0.1 + 0.2 === 0.3` exactly; `1.005` rounding; plus the **lint test** asserting `no-restricted-syntax` fires on a float quantity |
| I-2 exact, order-independent addition | Property test: the five seed components sum to `35.3221 kg` under every permutation |
| I-3 trailing zeros survive | `24` kg formats as `24.000`; survives a store/read round trip |
| I-4 rounding only in formatter | No non-formatter operation changes precision; asserted across the operation set |
| I-5 conversion round-trips | `g → kg → g` returns the original, for every seed value |
| I-6 unit mismatch rejected at compile time | **Type-level test** (`expect-type` or equivalent) — a runtime test would prove the wrong thing |
| I-7 totality | Zero, negative, and very large values all defined; no throw from arithmetic |

The seed components give a concrete fixture set: `1240.0 g ± 6.0` · `386.0 g ± 2.0` · `94.0 g ± 0.5` ·
`24.000 kg ± 0.120` · `9.600 kg ± 0.048`.

**I-6 deserves its own note.** It is a *compile-time* guarantee, so it needs a type-level assertion. A runtime
test that catches a thrown error would be testing a fallback that should never be reachable, and would pass
even if the compile-time guarantee were lost.

---

### Integrations

**None.** No external systems, no adapters, no network. The unit sits beneath every integration in the
product; nothing sits beneath it.

---

### Consumers (planned)

What depends on this bolt, and why the surface is shaped as it is:

| Consumer | Uses |
|----------|------|
| bolt `002-001-weighing-kernel` | `compare` for tolerance zones — **on unrounded values** (I-4) |
| bolt `003-001-weighing-kernel` | `add`, `subtract`, `compare` for scale selection and remaining |
| units `003`, `004` | `parse` at the adapter boundary, where decimal strings arrive from the dummies |
| units `007`–`011` | `format` for every displayed and printed figure |
| unit `012` | `format` only — the UI performs no quantity arithmetic (boundary B5) |

Unit 012 taking `format` **and nothing else** is a deliberate constraint, not an observation: the browser
holding arithmetic would put weighing logic in the least trustworthy place.

---

### Carried to Stage 3 (ADR)

The Stage 1 open question stands, now sharpened by this design:

1. **Global vs scoped `decimal.js` configuration.** The library is globally configurable; a global setting is
   action at a distance, and any other consumer in the process could change rounding for the whole product.
   The sealed core makes a scoped `Decimal` constructor feasible — the ADR should decide whether to pay for it.
2. **Brand by intersection or by wrapper.** `coding-standards.md` sketches
   `type Quantity = Decimal & { readonly __brand: 'Quantity' }`. That is an **intersection**: it inherits every
   `Decimal` method, including `toNumber`, `round` and `toFixed` — which would reopen the escape hatch this
   design just closed and breach I-4. A wrapper is strictly safer and strictly less ergonomic.

   **These two are in tension and the resolution is not obvious.** Note that the design above already assumes
   `toNumber` is absent, which the intersection approach cannot deliver. Worth resolving explicitly rather
   than letting the standard's sketch settle it by default.
3. **Enforcing the `internal/` boundary** — package export map, lint rule, or both.

Decided at Stage 3. **Not decided here.**
