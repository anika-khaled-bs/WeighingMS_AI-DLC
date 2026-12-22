---
bolt: 001-001-weighing-kernel
created: 2026-12-21T16:58:00Z
status: accepted
superseded_by: null
---

# ADR-1: Brand `Quantity` by wrapper, not by intersection

## Context

NFR-16 states: *"Weight arithmetic uses fixed-point decimal; floating point is not permitted for quantities."*
This is the dominant constraint of the product — a breach corrupts every traceability record and every MES
posting, with **no symptom at the point of failure**. The station would continue reporting plausible numbers.

`coding-standards.md` already sketches the mechanism:

```ts
type Quantity = Decimal & { readonly __brand: 'Quantity' };
```

That is an **intersection type**. A branded intersection makes a raw `number` fail to satisfy `Quantity`,
which is the stated goal and is genuinely achieved. But it also inherits **every method on `Decimal`**,
including:

- `toNumber()` — converts to an IEEE-754 double. A one-call exit from NFR-16.
- `round()`, `toFixed()`, `toDecimalPlaces()` — round outside the formatter.
- `toJSON()` — serialisation this unit does not control.

The Stage 1 domain model fixed seven invariants. Two of them are directly contradicted by that surface:

- **I-4**: rounding occurs **only** in `QuantityFormatter`. A value rounded mid-computation can cross a
  tolerance boundary and change a verdict — `94.549 g` rounding to `94.5 g` is the difference between a
  reading being judged on what was measured and on what was displayed.
- **I-1**: no quantity is represented as, or converted through, an IEEE-754 float. `toNumber()` is exactly
  that conversion, available on every quantity in the product.

The Stage 2 technical design went further and **assumed `toNumber` is absent** from the public surface. The
intersection approach cannot deliver that assumption. So the design and the written standard are in conflict,
and the conflict must be resolved deliberately rather than by whichever one the implementer reads first.

## Decision

**`Quantity` is an opaque wrapper over `Decimal`, not an intersection with it.**

The underlying `Decimal` is held as a private field inside the sealed core and is **never exposed**. The
public surface is exactly the operation set named in the Stage 2 design — `add`, `subtract`, `compare`,
`isZero`, `isNegative`, `convert`, `format`, `parse`, `tryParse`, and construction via `quantity()`.

Specifically:

- **No `toNumber`** on the public surface, in any form.
- **No rounding method** except `format`, which is display-only and returns a `string`, not a `Quantity`.
- The raw `Decimal` type is **not exported** from `packages/shared`, enforced by the package export map so
  that reaching past the boundary fails to resolve rather than succeeding quietly.
- `coding-standards.md` is **amended** to carry the wrapper form instead of the intersection sketch, so the
  standard and the code agree.

## Rationale

The intersection is more ergonomic and is what the standard already says. It is rejected because it defends
against the *wrong* failure.

A branded intersection prevents a `number` being used **where a `Quantity` is expected**. That is a real
protection, but it is not the dangerous direction. The dangerous direction is a `Quantity` being turned
**into** a `number` — which the intersection permits on every value, in one call, with no lint rule able to
distinguish a legitimate `toNumber` from a catastrophic one.

The `no-restricted-syntax` rule in `coding-standards.md` catches `parseFloat`, `Number()` and unary `+`. It
does **not** catch `.toNumber()`, because that is an ordinary method call on an ordinary object. Adding a rule
for it would be possible, but a lint rule banning a method the type does not have is strictly weaker than a
type that never had the method.

The decisive argument is about where the error surfaces. Floating-point corruption of a weight is silent: the
figure stays plausible, the batch completes, the ticket prints, the MES accepts the posting. Nothing
downstream can detect it — there is no checksum, no second measurement, no operator cross-check on the fourth
decimal place. Where an error cannot be detected after the fact, the only effective control is making it
unrepresentable.

The cost is real and is accepted: every call site must use the module's functions rather than chaining methods
on the value, and the wrapper adds an allocation per operation. The unit is on the hot path — `format` runs at
≥10 Hz off the weight stream — so this is measured rather than assumed (see Risks).

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|--------------|
| **Intersection brand** — `Decimal & { __brand }`, as `coding-standards.md` sketches | Already the written standard; zero wrapping cost; full `Decimal` API available; most ergonomic | Inherits `toNumber`, `round`, `toFixed` — breaching I-1 and I-4 on every value in the product; lint cannot distinguish legitimate from catastrophic use | Defends the harmless direction (`number` → `Quantity`) while leaving the dangerous one (`Quantity` → `number`) wide open |
| **Intersection plus a lint rule banning `.toNumber()`** | Keeps ergonomics; closes the main hole | A lint rule is bypassable with a disable comment and relies on the rule being maintained; does not close `round`/`toFixed`; no compile-time guarantee | Strictly weaker than removing the method. A disable comment on a quantity conversion is exactly what a rushed change looks like |
| **Class-based `Quantity` with private field** | Encapsulates well; familiar; methods chain naturally | Invites inheritance and the mutable-state patterns that follow it; `instanceof` across package boundaries is fragile; the Stage 1 model is explicit that this is a value, not an object with identity | Rejected in Stage 2 for the same reason — a mutable quantity would let a formatter alter a value being recorded |
| **Decimal strings everywhere, no in-memory type** | Impossible to do float arithmetic on a string; trivially serialisable | Every operation becomes parse-compute-format; no type safety on units at all; parsing on the hot path at 10 Hz | Pushes the problem to every call site instead of solving it once. Units would be unchecked, losing I-6 |

## Consequences

### Positive

- `toNumber` is **unrepresentable**, not merely discouraged. NFR-16 is enforced by the type system rather than
  by reviewer vigilance, which is what `tech-stack.md` says the TypeScript choice is *for*.
- I-4 holds structurally: no code path can round a quantity outside `format`, so display can never decide a
  tolerance verdict.
- The public surface is small and auditable. A reviewer can read the whole contract in one screen and know
  what any consumer is capable of doing to a quantity.
- A leaked `Decimal` becomes impossible rather than merely unlikely — the export map makes it a resolution
  failure.
- Unit 012 (the browser) can be given `format` **and nothing else**, which is the mechanism for boundary B5.

### Negative

- **Less ergonomic at every call site.** `add(a, b)` rather than `a.plus(b)`. Every consumer in units 003–012
  pays this, 44 bolts' worth.
- **Deviates from a written standard**, so `coding-standards.md` must be amended or the two will disagree —
  and a future reader hitting the friction will be tempted to "simplify" back to the intersection. The
  amendment is part of this decision, not a follow-up.
- An allocation per operation, where the intersection had none.
- Any `Decimal` capability not in the public surface requires a deliberate addition — including `multiply` and
  `divide`, which Stage 2 deliberately omitted. This is intended friction, but it is friction.

### Risks

- **Hot-path performance.** `format` runs per sample at ≥10 Hz against the NFR-01 budget of ≤200 ms
  end-to-end. *Mitigation*: the budget is measured end-to-end in bolt `013-004-scale-integration`, with ~100 ms
  of the 200 ms already consumed by sampling. If wrapper allocation proves material there, the remedy is to
  memoise formatting of unchanged values — not to reopen the type. Recorded so that bolt knows to look.
- **Standard drift.** If `coding-standards.md` is not amended, the codebase and the standard disagree and the
  next reader may trust the standard. *Mitigation*: the amendment is in scope for the Implement stage of this
  bolt, not deferred.
- **Pressure to add an escape hatch.** Some future integration will want a raw number — a charting library, a
  third-party API. *Mitigation*: such a conversion belongs at that integration's boundary, converting from the
  **formatted string**, and must never be added to the kernel's surface. Any future ADR proposing `toNumber`
  should supersede this one explicitly rather than amend it quietly.

## Related

- **Stories**: `001-exact-decimal-quantity`, `002-unit-and-precision`
- **Requirements**: **NFR-16** (dominant), FR-13
- **Invariants**: I-1 (no float), I-4 (rounding only in formatter), I-6 (unit mismatch rejected at compile time)
- **Standards**: **`coding-standards.md` must be amended** — replace the intersection sketch under *The
  quantity rule* with the wrapper form. `tech-stack.md` needs no change; it names `decimal.js` without
  prescribing how it is wrapped
- **Previous ADRs**: none — this is the first ADR in the project
- **Related ADRs**: `ADR-2` (scoped `decimal.js` configuration) — the same sealed core is the mechanism for both
