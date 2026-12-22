---
bolt: 025-008-recipe-and-materials
created: 2026-12-22T20:00:00Z
status: accepted
superseded_by: null
---

# ADR-6: Tolerance is absolute data on the component, never a derived percentage

## Context

Every component carries a target and a tolerance. The question is how tolerance is
*represented*, and three forms are plausible:

- **ABSOLUTE** — a quantity in the component's own unit: `94.0 g ± 0.5 g`
- **PERCENT** — a fraction of target: `94.0 g ± 0.53%`
- **BANDED** — explicit minimum and maximum: `93.5 g … 94.5 g`

The seed data settles it, and the reasoning is worth recording because the
percentage form is superficially attractive. It is compact, it generalises across
recipe scaling, and MES systems often express tolerance that way.

Here are the five seed tolerances as fractions of their targets:

| Component | Target | Tolerance | As a percentage |
|---|---|---|---|
| Remazol Brill. Blue RSPL | 1240.0 g | 6.0 g | **0.484%** |
| Remazol Red RB | 386.0 g | 2.0 g | **0.518%** |
| Remazol Yellow RGB | 94.0 g | 0.5 g | **0.532%** |
| Sodium Sulphate | 24.000 kg | 0.120 kg | **0.500%** |
| Soda Ash | 9.600 kg | 0.048 kg | **0.500%** |

**They are not a consistent fraction.** They cluster near 0.5% — close enough that
0.5% looks like the underlying rule and the variation like rounding — but they are
five different numbers.

That near-miss is the trap. A developer who notices "it's about half a percent"
could reasonably implement `tolerance = target × 0.005` and see four of the five
components land within a gram of the documented value.

## Decision

**Tolerance is stored and transported as an ABSOLUTE quantity, in the component's
own unit, exactly as the MES supplies it. It is never derived, and never
round-tripped through a percentage.**

- `cached_component.tolerance_qty` is `TEXT`, holding the decimal string.
- The adapter rejects a tolerance arriving as a JSON number.
- No code computes a tolerance from a target.
- A component with no tolerance is **rejected as unweighable**, not defaulted.

## Rationale

The decisive argument is what the percentage form does to Yellow RGB. At a derived
0.5%, its tolerance becomes `0.47 g` rather than `0.5 g` — a band 6% narrower than
the one the MES issued. Every reading between 93.53 and 93.5, or 94.47 and 94.5,
would then be rejected as out of tolerance when the recipe says it is acceptable.

That failure is **silent and plausible**. The operator sees a reading refused, pours
a little more, and the batch completes. Nobody discovers the station is enforcing a
tolerance the recipe did not specify. Over time it produces unexplained overshoots
and a quiet loss of trust in the readout.

The same argument runs the other way: a derived percentage that is slightly *wider*
than the issued one would accept readings the recipe rejects, which is worse.

**BANDED was rejected for a subtler reason.** Storing min and max is lossless and
makes evaluation trivial, but it discards the *target*, which the operator pours
against and which appears on the ticket. Keeping target plus band means storing three
numbers where two suffice, with an invariant between them that could drift. Target
plus absolute tolerance is the minimal representation that preserves everything the
operator and the record need.

**Rejecting a missing tolerance rather than defaulting** follows the same logic. A
default — 0.5%, or zero, or infinity — would let a malformed recipe reach the
operator looking normal. A target without a tolerance is genuinely unweighable: there
is no answer to "is this acceptable?".

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| **PERCENT, derived from target** | Compact; survives recipe rescaling; how many MES systems express it | The seed data is **not** a consistent fraction. A derived 0.5% narrows Yellow RGB's band by 6%, silently rejecting readings the recipe permits | The failure is invisible: the operator just pours more |
| **PERCENT, stored per component** | Compact; preserves per-component variation | Requires a multiplication on every evaluation, which is a rounding decision on the product's core safety rule. `0.532% × 94.0` must land on exactly `0.5` | Introduces arithmetic where none is needed. ADR-1's rounding discipline would have to extend into tolerance evaluation |
| **BANDED — explicit min and max** | Lossless; evaluation is two comparisons with no arithmetic | Discards the target, which the operator pours against and the ticket prints. Storing target *and* band is three numbers with a drift-prone invariant | Not minimal, and the redundancy is the kind that goes stale |
| **ABSOLUTE** ✅ | Exactly what the MES supplies; no arithmetic; bounds derived by one addition each | Does not auto-scale if a recipe is rescaled | Rescaling is not a requirement, and if it ever is, it is the MES's job — the station must not invent target quantities |

## Consequences

### Positive

- The band the station enforces is **exactly** the band the MES issued. No
  derivation, no rounding, nothing to drift.
- A missing tolerance is caught at recipe load rather than discovered at the scale.
- Evaluation needs one addition and one subtraction, both exact — no precision or
  rounding mode is consulted anywhere in the core safety rule.
- The seed data documents its own reasoning: anyone who checks the five percentages
  sees immediately why they are not derived.

### Negative

- Tolerance does not scale automatically if a recipe quantity changes. Acceptable
  because recipe scaling is the MES's responsibility (C-01, C-02) and the station
  must not invent target quantities.
- Slightly more data on the wire than a single percentage. Irrelevant at five
  components.

### Risks

- **A future developer "simplifies" to a percentage.** The near-0.5% clustering
  makes this a genuinely attractive mistake, and four of five components would still
  look right. *Mitigation*: the test asserts all five tolerances exactly —
  `6.0 / 2.0 / 0.5 / 0.120 / 0.048` — which no single percentage reproduces, so the
  change fails the suite rather than passing review.
- **An MES that supplies percentages.** FCI's real interface is unknown. *Mitigation*:
  conversion would belong in the adapter, once, at the boundary — never in the domain.
  The domain's contract stays absolute.

## Related

- **Stories**: `008/001-load-recipe`, `001/003-tolerance-zone-evaluation`
- **Requirements**: FR-05, FR-18, **NFR-16**
- **Previous ADRs**: ADR-1 (exact decimals). This decision is why tolerance
  evaluation needs no multiplication, which is what keeps ADR-1's rounding rule out
  of the core safety path
