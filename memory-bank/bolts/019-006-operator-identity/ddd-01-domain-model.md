---
stage: model
bolt: 019-006-operator-identity
created: 2026-12-22T19:00:00Z
---

## Static Model: operator login

### Entities

- **`Operator`**: id, display name, **role**, badge id, enabled.
- **`Credential`**: per-operator salted scrypt hash. **Never leaves this unit.**
- **`Session`**: one active per station, persisted (NFR-06).

### Value Objects

- **`Role`**: `operator` | `supervisor`.
- **`LoginResult`**: success, or **one** failure value. Distinguishing "unknown
  badge" from "wrong PIN" hands an attacker a badge oracle.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| I-1 | Authentication is **local** | NFR-03 / AC-09. A partition must not lock out a running line |
| I-2 | The PIN is stored only as a salted hash | A six-digit PIN is one of a million; the KDF cost is the only defence |
| I-3 | Refusal is **indistinguishable** across causes, in message **and timing** | The response time is an oracle if only the message is generic |
| I-4 | Badge-only login is impossible | A badge is a bearer token (D-05, NFR-12) |
| I-5 | No credential material reaches a log, an audit event, or a return value | Trails are exported |
| I-6 | Rate limiting applies to **unknown** badges too | A lockout that only fires on real badges identifies real badges |
