---
stage: test
bolt: 021-006-operator-identity
created: 2026-12-22T19:05:00Z
---

## Test Report: step-up and authorisation

### Result

| Gate | Result |
|------|--------|
| Tests | **170 passed / 170** |

### Coverage

| Invariant | Notable |
|---|---|
| **A-1** | After a step-up the session role is asserted still `operator`, and `authorise(override)` still refuses. **Nothing was elevated** |
| **A-2** | Both identities and the reason asserted on the audit event |
| **A-3** | `selfAuthorised: true` recorded when supervisor and operator are the same person |
| **A-4** | An unregistered action refused — the cast-subverted case the type system cannot catch |
| **A-5** | Every action × unauthenticated asserted refused |
| **A-6** | `requiresStepUp(override)` true even for a logged-in supervisor |

An operator attempting to authorise their **own** override is refused, which is the
practical shape of NFR-12.
