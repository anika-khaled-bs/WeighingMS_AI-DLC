---
stage: plan
bolt: 040-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Plan: login screen

Story `003-login-screen`. FR-28, NFR-07, NFR-12, **D-12**, **ADR-8**.

**Unblocked by D-12.** No login exists in the prototype; this screen is designed
entirely from requirements.

### Acceptance Criteria

- No view reachable without a session
- PIN masked, never echoed, cleared on every outcome
- Generic refusal — the message must not reveal which factor failed
- Manual entry visible **only** when the scanner is down
