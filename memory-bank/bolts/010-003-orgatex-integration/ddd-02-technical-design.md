---
stage: design
bolt: 010-003-orgatex-integration
created: 2026-12-22T17:22:00Z
---

## Technical Design: recipe cache

### Architecture Pattern

The same read-through cache as bolt 009, over `cached_component`. Parsing from the
stored decimal string directly into `Quantity` — never through `parseFloat`,
`Number()` or a JSON number.

### Data Model

`cached_component` (migration 2). All quantity columns `TEXT`; a test asserts the
column types rather than trusting the migration was written correctly.

### Validation

Rejected before caching: empty component list, duplicate sequence numbers, zero
target, missing tolerance. Each returns a named reason the UI can render.

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-05 | Recipe load with sequence preserved |
| NFR-16 | Strings end to end; a JSON number is rejected at the adapter |
| NFR-03 | Cached recipe served when the MES is down |
| DR-03 | `authoritative: false` and an age on every component |
