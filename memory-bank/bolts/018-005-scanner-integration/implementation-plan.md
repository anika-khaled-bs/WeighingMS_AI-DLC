---
stage: plan
bolt: 018-005-scanner-integration
created: 2026-12-22T23:00:00Z
---

## Implementation Plan: scanner degradation

Story `003-scanner-unavailable`. FR-33, FR-34, **D-12**, **ADR-8**.

### The decision that unblocked this bolt

Blocked since Checkpoint 3 on a question the implementer should not answer alone:
with badge-scan login, does a dead scanner stop the station?

**D-12**: no. Manual operator-id entry with the PIN still required, available only
while the scanner is actually unavailable.

### Deliverables

| Path | Purpose |
|------|---------|
| `src/scanner/scanner-service.ts` | Availability tracking, the degradation policy, fallback auditing |
| `src/identity/identity-service.ts` | `loginWithOperatorId`, gated on scanner state |

### Acceptance Criteria

- Unavailability reported on the strip within 5 s
- Touch selection unaffected — it was never a degradation
- Manual credential entry **refused** while the scanner works
- Every fallback audited distinctly
