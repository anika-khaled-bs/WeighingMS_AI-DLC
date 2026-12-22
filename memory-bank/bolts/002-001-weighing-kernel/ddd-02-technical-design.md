---
stage: design
bolt: 002-001-weighing-kernel
created: 2026-12-22T15:05:00Z
---

## Technical Design: tolerance evaluation

### Architecture Pattern

A single pure function in `packages/shared/tolerance.ts`, alongside `quantity.ts`.
`coding-standards.md` already names the file and sets a 100% coverage target on it.

### Layer Structure

None. One module, one exported function plus the band helpers it needs.

### API Design

| Operation | Shape |
|---|---|
| `evaluateZone(reading, band)` | `(Quantity<U>, ToleranceBand<U>) → ToleranceZone` |
| `band(target, tolerance)` | `(Quantity<U>, Quantity<U>) → ToleranceBand<U>` |
| `bandMin` / `bandMax` | `(ToleranceBand<U>) → Quantity<U>` |
| `isWithinTolerance(reading, band)` | `→ boolean` — sugar for `zone === 'ok'` |

Unit safety carries over from bolt 001: operands are `Quantity<NoInfer<U>>`, so
comparing grams against a kilogram band fails to compile.

### Data Model · Integrations

None. No persistence, no I/O.

### Security Design

Not security-sensitive in itself, but it is **the gate every confirmation passes
through**. A defect here permits an out-of-tolerance weighing to be recorded as
compliant — a silent correctness failure with no downstream detector. Mitigated by
total coverage against the Step 22 boundary set rather than by runtime validation.

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-18 | The four-zone function |
| NFR-16 | Comparisons via the kernel's `compare`; no relational operators, no floats |
| NFR-01 | Runs per sample at ≥10 Hz; allocation-light, no construction of intermediate quantities beyond the two bounds |

### Testing Strategy

The **Workbook Step 22 boundary set is the contract**: `93.4 / 93.5 / 94.0 / 94.5 /
94.6` → `near / ok / ok / ok / over`, swept across all five seed components.

Plus an explicit test that `target + tol` exactly is `ok` and not `over` — the
off-by-one a naive `>` ordering would introduce.
