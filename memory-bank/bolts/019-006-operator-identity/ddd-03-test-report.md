---
stage: test
bolt: 019-006-operator-identity
created: 2026-12-22T19:05:00Z
---

## Test Report: operator login

### Result

| Gate | Result |
|------|--------|
| Tests | **170 passed / 170** in `packages/api` (29 new across bolts 019-021) |
| Typecheck · Lint | clean |

### Security coverage

| Invariant | Notable |
|---|---|
| **I-3** | An unknown badge and a wrong PIN are asserted to return **exactly equal** results |
| **I-2** | Two operators with the **same PIN** have different hashes — proves the salt is per-credential. Without it, one cracked PIN reveals everyone who shares it, a real risk at six digits |
| **I-5** | The whole audit trail serialised and grepped for the PIN, the wrong PIN, **and the badge id** — all absent |
| **I-5** | A failed login records that a login failed, never which badge was tried |
| **I-6** | Five failures against an **unknown** badge throttle it |
| KDF cost | `N >= 2^15` asserted, so weakening it fails the suite rather than passing review |

### A note on what is NOT tested

Timing equalisation is implemented (a decoy KDF run on unknown badges) but **not
asserted by a test**. A timing assertion in CI would be flaky to the point of being
harmful — it would fail on a loaded runner and get disabled, leaving a test that
reads as coverage and provides none. The mechanism is instead documented at the call
site and in ADR-5.

Worth naming rather than leaving as a silent gap: this is the one security property
here that rests on review rather than on a test.
