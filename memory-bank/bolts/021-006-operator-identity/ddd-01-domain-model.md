---
stage: model
bolt: 021-006-operator-identity
created: 2026-12-22T19:00:00Z
---

## Static Model: step-up and authorisation

Stories `003-supervisor-step-up`, `004-role-authorisation`. FR-23, FR-28, NFR-12.

### Value Objects

- **`Action`**: closed enumeration of the 11 privileged actions.
- **`AuthorisationDecision`**: permitted, or refused with a **named reason** and the
  required role.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| A-1 | Step-up is a **one-shot grant**; no elevated state is stored | A supervisor who walks away must not leave an elevated terminal |
| A-2 | Step-up records **both identities** and the reason | An override with no attributable approver is worse than none |
| A-3 | Self-authorisation is **flagged, not blocked** | On a night shift the supervisor may be the only person present; blocking would teach credential sharing |
| A-4 | Authorisation **fails closed** | Defaulting to permitted is how gaps ship |
| A-5 | One decision function, reached by every route | Function keys are a second input path to the same actions |
| A-6 | Being logged in is not authorising | An override needs credentials at the moment of use |
