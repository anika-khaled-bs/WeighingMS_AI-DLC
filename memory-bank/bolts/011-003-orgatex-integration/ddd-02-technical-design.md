---
stage: design
bolt: 011-003-orgatex-integration
created: 2026-12-22T17:27:00Z
---

## Technical Design: consumption write-back

### Architecture Pattern

**Every posting goes through the queue**, including when the MES is up.

A "post directly, fall back to the queue on failure" design has two code paths for
one operation, and the rarely-exercised path is the one that matters. One path means
the offline behaviour is exercised by every happy-path test too.

### Security Design

C-02 — the station modifies nothing in OrgaTEX except consumption — is enforced by
the **port interface having no other mutating method**, not by review.

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-26 | Posting with idempotency key |
| C-02 | Single write method on the port |
| NFR-16 | `actualQty` serialised as a string; a number would be IEEE-754 |
