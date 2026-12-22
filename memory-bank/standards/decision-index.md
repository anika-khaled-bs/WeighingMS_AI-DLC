---
last_updated: 2026-12-21T16:58:00Z
total_decisions: 2
---

# Decision Index

This index tracks all Architecture Decision Records (ADRs) created during Construction bolts.
Use this to find relevant prior decisions when working on related features.

## How to Use

**For Agents**: Scan the "Read when" fields below to identify decisions relevant to your current task. Before implementing new features, check if existing ADRs constrain or guide your approach. Load the full ADR for matching entries.

**For Humans**: Browse decisions chronologically or search for keywords. Each entry links to the full ADR with complete context, alternatives considered, and consequences.

---

## Decisions

<!-- Entries are appended below in reverse chronological order (newest first) -->

### ADR-2: Scope `decimal.js` configuration to a private constructor

- **Status**: accepted
- **Date**: 2026-12-21
- **Bolt**: 001-001-weighing-kernel (001-weighing-kernel)
- **Path**: `bolts/001-001-weighing-kernel/adr-2-scoped-decimal-configuration.md`
- **Summary**: `tech-stack.md` selects `decimal.js` as the mechanism for NFR-16 but says nothing about how it is configured, which is where the residual risk sits. The sealed core creates a private `Decimal` constructor with explicitly pinned configuration, and all quantity arithmetic uses that constructor rather than the global `Decimal`.
- **Read when**: Touching anything in `packages/shared/internal/`; adding a `decimal.js` dependency to another package; upgrading `decimal.js`; **introducing `multiply` or `divide`** — the pinned `precision` value is deliberately unjustified until an operation can exceed its inputs' precision, and that ADR must justify it; debugging an arithmetic result that differs between processes.

### ADR-1: Brand `Quantity` by wrapper, not by intersection

- **Status**: accepted
- **Date**: 2026-12-21
- **Bolt**: 001-001-weighing-kernel (001-weighing-kernel)
- **Path**: `bolts/001-001-weighing-kernel/adr-1-quantity-brand-by-wrapper.md`
- **Summary**: NFR-16 prohibits floating point for quantities, and `coding-standards.md` sketches a branded **intersection** type that would inherit `toNumber`, `round` and `toFixed` from `Decimal` — breaching invariants I-1 and I-4 on every quantity in the product. `Quantity` is instead an opaque **wrapper** over `Decimal` whose underlying value is never exposed, with no `toNumber` and no rounding method except display-only `format`.
- **Read when**: Working with quantities, weights, targets, tolerances, tare or surplus **anywhere** in the product; wanting a raw `number` from a quantity — the answer is no, and the conversion belongs at the consuming integration's boundary from the *formatted string*; adding an operation to `packages/shared/quantity.ts`; wondering why call sites use `add(a, b)` rather than `a.plus(b)`; reconciling the codebase against the intersection sketch still shown in older copies of `coding-standards.md`. **Supersede this ADR explicitly rather than amending it quietly if `toNumber` is ever proposed.**

---

## Notes

Both ADRs come from the first bolt of the first unit, which is not a coincidence: `001-weighing-kernel` exists
to satisfy **NFR-16**, the product's dominant constraint, and both decisions are about making a breach of it
*unrepresentable* rather than merely discouraged. They share one mechanism — the sealed core — so ADR-2
depends on ADR-1 having been decided first.

The common thread, and the reason both were judged ADR-worthy: **floating-point corruption of a weight is
silent**. The figure stays plausible, the batch completes, the ticket prints, the MES accepts the posting. No
checksum, no second measurement, no operator cross-check on the fourth decimal place. Where an error cannot be
detected after the fact, the only effective control is preventing its representation.
