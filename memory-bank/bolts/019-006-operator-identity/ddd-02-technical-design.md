---
stage: design
bolt: 019-006-operator-identity
created: 2026-12-22T19:02:00Z
---

## Technical Design: operator login

### Data Model

`operator`, `credential`, `session`, `login_attempt` — migration 4. The attempt
table stores a **SHA-256 digest** of the badge, never the badge: a table of clear
badge ids beside the credential table would be a list of valid authentication
factors.

### Security Design

See **ADR-5** in full. The four mechanisms:

| Concern | Mechanism |
|---|---|
| Low-entropy secret | scrypt `N = 2^16`, per-credential salt |
| Timing oracle | Decoy KDF run on unknown badges; `timingSafeEqual` on the keys |
| Enumeration | One failure value; rate limit on digests, including unknown badges |
| Credential leakage | Nothing returns, logs or audits a PIN, hash or salt |

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-28, D-05 | Badge + PIN, verified locally |
| NFR-03 / AC-09 | No network in the login path |
| NFR-12 | No shared accounts; idle timeout ends unattended sessions |
| NFR-06 | Sessions persisted, so resume can attribute work |
