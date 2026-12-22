---
stage: model
bolt: 010-003-orgatex-integration
created: 2026-12-22T17:20:00Z
---

## Static Model: recipe and material masters

Story `002-read-recipe-and-masters`. FR-05, NFR-16, DR-03.

### Value Objects

- **`CachedComponent`**: name, code, colour, sequence, `target` / `tolerance` /
  `tare` as **`Quantity`**, unit, scale id, axis max, lot, container.
  - `code` is the identity key. The `id` prefix is **not** reliable.
  - `axisMax` is a presentation parameter, **not** scale capacity.
- **`RecipeSnapshot`**: components plus age and `servedFromCache`.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| R-1 | Decimals survive MES → JSON → SQLite `TEXT` → `Quantity` | Every link is a place precision could be lost, and a lost digit is a wrong target |
| R-2 | Components are ordered by **MES sequence** | Dyestuffs before auxiliaries is a process requirement, not a display preference |
| R-3 | Tolerance is **stored data**, never derived from a percentage | Seed tolerances are 0.48% and 0.53% of target — not a consistent fraction |
| R-4 | An invalid recipe is rejected **before** anything is cached | A half-cached recipe would reach the operator as a half-rendered rail |
| R-5 | A refresh replaces the component set | ADR-3; a component dropped upstream must not linger |
