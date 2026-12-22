---
stage: test
bolt: 022-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Test Report: queue and eligibility

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** in `packages/api` |
| Typecheck · Lint | clean |

### Coverage

**The D-06 divergence has its own test.** `B-24188` is `QUEUED`, and the prototype
would permit selecting it. The test asserts refusal with `NOT_RELEASED`, so a later
reader who "fixes" it back to match the prototype fails the suite.

Also: `WEIGHING` accepted (proving NFR-06 is satisfiable); `COMPLETE` refused
**distinctly** from unreleased; cache age exposed; every refused entry carries a
reason.
