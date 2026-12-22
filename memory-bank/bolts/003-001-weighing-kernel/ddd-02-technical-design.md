---
stage: design
bolt: 003-001-weighing-kernel
created: 2026-12-22T15:45:00Z
---

## Technical Design: scale selection and weighing arithmetic

### Architecture Pattern

Pure functions in `packages/shared/weighing-math.ts`. The **capacity registry is a
parameter**, not an import — that is what keeps the kernel I/O-free while the real
registry lives in `004-scale-integration`.

### API Design

| Operation | Shape |
|---|---|
| `selectScale(target, tare, registry)` | → `{ ok: true, scale }` \| `{ ok: false, reason }` |
| `remaining(target, current)` | → `Quantity<U>`, clamped at zero |
| `surplus(current, band, convention?)` | → `Quantity<U>` |
| `isOverTolerance(current, band)` | → `boolean` |

A **discriminated result** rather than a thrown error or a nullable return: "no
suitable scale" is an expected operational condition, not an exception, and the
caller must render a reason.

Unit safety via `NoInfer` throughout, including on the registry parameter.

### Security Design

Not security-sensitive. The integrity concern is the same as the rest of the kernel:
a wrong scale selection is silently plausible — the reading looks fine, it is simply
taken at the wrong resolution.

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-12 | D-04 smallest-fit over gross load |
| FR-17 | Clamped remaining |
| FR-22 (part) | Surplus behind one named function with the convention as a parameter |
| NFR-16 | All comparisons via the kernel; no floats |

### Testing Strategy

All five seed components routed to their expected scale; a tare-aware case proving
gross is tested; explicit failures; a determinism test on tie-break. Surplus asserted
under **both** conventions, with the disagreement case called out explicitly.
