---
stage: model
bolt: 001-001-weighing-kernel
created: 2026-12-21T16:42:00Z
---

## Static Model: 001-weighing-kernel

Scope is the two stories in this bolt: `001-exact-decimal-quantity` and `002-unit-and-precision`. Tolerance
zones, scale selection and remaining/surplus arithmetic belong to bolts `002` and `003` of the same unit and
are **named here but not modelled**.

> **This unit is a pure library.** No I/O, no persistence, no network. Several DDD headings below are
> therefore legitimately empty, and are recorded as empty rather than padded with invented structure.

---

### Entities

**None.**

An entity has identity and a lifecycle. Nothing in this unit has either: a quantity of `94.0 g` is not a
*thing that changes over time*, it is a value. Two quantities of `94.0 g` are the same quantity, full stop —
there is no sense in which one is "the" 94 grams.

Introducing a `Quantity` entity with an id would be a modelling error that then propagates into every record
in the product.

---

### Value Objects

- **`Quantity`**: `{ amount: Decimal, unit: Unit }` — the central type of the entire product.
  - **Equality by value**, and specifically by *mathematical* value: `24 kg` equals `24.000 kg`.
  - **Immutable.** Every operation returns a new `Quantity`; none mutates the receiver. A mutable quantity
    would let a formatter alter a value being recorded.
  - A raw `number` **cannot satisfy it** (branded type). This is NFR-16 enforced by the compiler rather than
    by reviewer vigilance.
  - Trailing zeros are **significant to the operator** and must survive storage and retrieval: `24.000 kg`
    does not degrade to `24 kg`.
  - Arithmetic is exact decimal throughout. No operation may route through IEEE-754.

- **`Unit`**: closed enumeration — `g`, `kg`.
  - Closed, not open: an unknown unit is a data error, not something to coerce. The brief's glossary names
    only mass units for this build.
  - Carries its own **precision** (see `UnitPrecision`), so precision is a property of the unit rather than
    of whatever widget happens to be rendering.

- **`UnitPrecision`**: `{ unit: Unit, decimalPlaces: int }` — `kg` → 3, `g` → 1.
  - **Data, not code.** Held as a table so a third unit is a data change, not a release.
  - Governs **display only**. Stored and computed values keep full precision; see the invariant below.

- **`ConversionFactor`**: `{ from: Unit, to: Unit, factor: Decimal }` — `g` ⇄ `kg` at exactly `1000`.
  - Must round-trip exactly in both directions.
  - Conversion is **explicit**. There is no implicit coercion, so `kg` added to `g` is a compile-time
    rejection rather than a silent conversion.

---

### Aggregates

**None.**

An aggregate is a consistency boundary over entities. With no entities and no persisted state, there is
nothing to bound. The aggregates that *consume* this unit — `WeighingSession`, `Batch` — live in units 009
and 007.

This absence is the point: the kernel is deliberately dependency-free so its arithmetic can be proven in
isolation, before any consumer exists to mask a defect.

---

### Domain Events

**None.**

Nothing in this unit happens. Pure functions over values emit nothing. Events such as `ComponentConfirmed`
and `ToleranceOverridden` belong to unit 009.

A `QuantityCreated` event would be noise: it would fire ~10 times per second off the weight stream and carry
no information a consumer could act on.

---

### Domain Services

Stateless, pure, total. Each is a function rather than an object — "service" here is a DDD label, not an
instruction to build a class.

- **`QuantityArithmetic`**
  - Operations: `add`, `subtract`, `multiply`, `compare`, `isZero`, `isNegative`
  - Dependencies: none
  - **Unit-safe**: `add` and `subtract` reject mismatched units at compile time. `compare` likewise — no
    comparison of `g` against `kg` without an explicit conversion.
  - Comparison is by `.cmp` / `.lte` / `.gte`, never `<`, `>` or `===` (per `coding-standards.md`).
  - Division is deliberately **absent** from this bolt: it requires an explicit precision and rounding mode
    at the call site, and nothing in these two stories needs it. Adding it with a default rounding mode would
    be the kind of quiet decision this model exists to prevent.

- **`UnitConversion`**
  - Operations: `convert(quantity, targetUnit)`, `toBaseUnit`, `normalise(a, b)`
  - Dependencies: `ConversionFactor`
  - Exact and reversible: `g → kg → g` returns the original value, bit for bit.

- **`QuantityFormatter`**
  - Operations: `format(quantity)`, `formatWithUnit(quantity)`
  - Dependencies: `UnitPrecision`
  - **The only place in the entire product where rounding is permitted.**
  - Pads to the unit's precision: `24` kg renders `24.000`, not `24`.
  - Decimal separator is `.` for this English build; externalised per NFR-11, not hard-coded at call sites.

- **`QuantityParser`**
  - Operations: `parse(string, unit)`, `tryParse(string, unit)`
  - Dependencies: none
  - Accepts the **decimal string** form used at rest and in transit, producing a `Quantity` directly.
  - **Never routes through `parseFloat`, `Number()` or unary `+`** — the three forms banned by the
    `no-restricted-syntax` rule. Parsing is the exact boundary where NFR-16 is most often lost, because the
    wire format is text and the lazy conversion is one character long.
  - `parse` throws on malformed input; `tryParse` returns a typed result. Both reject silently-lossy input
    rather than truncating it.

---

### Repository Interfaces

**None.**

No persistence in this unit. The `TEXT`-column storage strategy that preserves these values is a concern of
the units that own records (009, 010) and of `data-stack.md`.

Worth stating explicitly, because the obvious-looking alternative is wrong: a `QuantityRepository` would
imply quantities are stored independently and referenced, when in truth every quantity is stored **inline on
the record that owns it** — an actual weighed amount belongs to its `WEIGHING_RECORD` and nowhere else.

---

### Invariants

Properties that must hold across every operation in this unit. These are the testable core of the model.

| # | Invariant | Why it matters |
|---|-----------|----------------|
| I-1 | No quantity is ever represented as, or converted through, an IEEE-754 float | **NFR-16.** Violated once, every downstream figure is suspect |
| I-2 | Addition is exact and order-independent | The five seed components must total `35.3221 kg` regardless of summation order |
| I-3 | Trailing zeros survive storage and retrieval | `24.000 kg` carries operator-visible precision; `24 kg` claims less |
| I-4 | Rounding occurs **only** in `QuantityFormatter` | A value rounded mid-computation can cross a tolerance boundary and change a verdict |
| I-5 | Conversion round-trips exactly in both directions | Scale selection and display both convert; drift would be invisible and cumulative |
| I-6 | Operations on mismatched units are rejected at **compile time** | A runtime check can be reached in production; a compile error cannot |
| I-7 | Every operation is **total** — defined for every input, including negative and zero | A scale below zero is a real condition, not an exceptional one |

**I-4 has a consequence worth stating at the model level**: tolerance evaluation (bolt `002`) must run on the
**unrounded** value. If display rounding fed the zone check, `94.549 g` would render as `94.5` and could be
judged against the rounded figure — letting presentation decide a safety verdict. Display never decides.

---

### Ubiquitous Language

Terms are taken **verbatim from `brief.md` §16 (Glossary)** per `coding-standards.md`. The brief warns FCI's
terminology may differ, so nothing is paraphrased — a term that was never paraphrased can be renamed by
search.

- **Quantity**: an amount of material with a unit of measure. Always exact; never a floating-point number.
- **Unit** *(of measure)*: `g` or `kg`. Carries its own display precision.
- **Precision**: the number of decimal places a unit is displayed to — `kg` 3, `g` 1. A display property,
  not a storage property.
- **Target**: the quantity a recipe calls for. Modelled downstream; it *is* a `Quantity`.
- **Actual**: the quantity genuinely dispensed. Likewise a `Quantity`.
- **Tare**: the container's own weight, subtracted to yield net. A `Quantity`.
- **Tolerance**: the permitted deviation either side of target. **Data on the component, expressed as a
  `Quantity`** — not a percentage derived from target.
- **Net** / **Gross**: dispensed material alone / material plus container.

Deliberately **not** used: `amount`, `value` or `weight` for quantity; `uom` for unit; `deviation` for
tolerance; `ingredient` for component.

---

### Not modelled in this bolt

Named so the boundary is explicit, not because they are unknown:

| Concept | Owner |
|---------|-------|
| `ToleranceZone` — `over` / `ok` / `near` / `under` | bolt `002-001-weighing-kernel` |
| `ScaleSelectionRule` — smallest scale that fits (D-04) | bolt `003-001-weighing-kernel` |
| `Remaining`, `Surplus` | bolt `003-001-weighing-kernel` |
| `WeighingRecord`, `WeighingSession` | unit `009-weighing-session` |
| Persistence of quantities as `TEXT` | units `009`, `010`; `data-stack.md` |

---

### Open question for Stage 3 (ADR)

**How a decimal quantity is represented, and how that representation is kept sealed.**

The approved tech stack names `decimal.js`, so the library is settled. What is *not* settled, and what the
ADR must fix:

1. **Precision and rounding configuration.** `decimal.js` is globally configurable, and a global setting is
   action at a distance — one library consumer could change rounding for the whole product.
2. **Whether the branded type wraps or extends.** `coding-standards.md` sketches
   `type Quantity = Decimal & { readonly __brand: 'Quantity' }`, which is an intersection: it inherits every
   `Decimal` method, including ones that would breach I-4 and I-6. A wrapper exposing only the approved
   operations is stricter but costs ergonomics at every call site.
3. **How the raw `Decimal` type is prevented from leaking** across the package boundary, given that a leaked
   `Decimal` is a quantity with none of these invariants attached.

Recorded here, decided at Stage 3. **Not decided now** — picking one quietly at modelling time is exactly the
failure the ADR stage exists to prevent.
