---
stage: model
bolt: 011-003-orgatex-integration
created: 2026-12-22T17:25:00Z
---

## Static Model: consumption write-back

Story `003-post-actual-consumption`. FR-26, C-02, DR-02.

### Value Objects

- **`ConsumptionPosting`**: batch, component, actual quantity (string), unit, lot,
  operator, overridden flag, recorded-at, **idempotency key**.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| P-1 | Posting is the **only** write to OrgaTEX | C-02, enforced by the port exposing no other mutating method |
| P-2 | Every posting carries a deterministic idempotency key | A crash between post and acknowledgement is the normal route to a retry |
| P-3 | The same key posts **once** | Duplicate consumption corrupts MES stock |
| P-4 | The posted quantity is exactly the confirmed one | No rounding in transport |
| P-5 | A failed post leaves the **local record authoritative** | DR-01. The station's record is not contingent on the MES accepting it |
