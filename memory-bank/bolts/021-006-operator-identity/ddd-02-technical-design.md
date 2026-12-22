---
stage: design
bolt: 021-006-operator-identity
created: 2026-12-22T19:02:00Z
---

## Technical Design: step-up and authorisation

### The rule registry

`Record<Action, Rule>` — **exhaustive by construction**. Adding a member to `Action`
without a rule is a **compile error**, not a runtime gap. That is stronger than a
lookup returning `undefined`, because it cannot reach production.

The `undefined` branch is retained anyway: the type can be subverted by a cast at a
call site, and the safe answer to "I do not know" is no.

### Step-up

Returns a value consumed immediately and stored nowhere. The convenient
alternative — elevate the session for a few minutes — is the failure NFR-12 exists
to prevent.
