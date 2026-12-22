---
stage: test
bolt: 009-003-orgatex-integration
created: 2026-12-22T17:05:00Z
---

## Test Report: OrgaTEX adapter and batch cache

### Result

| Gate | Result |
|------|--------|
| Tests | **51 passed / 51** in `packages/api` (18 new) |
| Typecheck | clean |
| Lint | clean |

Tested against the **real Dummy OrgaTEX over HTTP**, with faults injected through the
dummy's own switches. A mock would have tested this bolt's idea of the contract; the
dummy is the contract.

### Coverage

| Invariant | Notable |
|---|---|
| **O-1** IR-07 | **An architectural test walks `packages/api/src` and fails if `fetch(` or `/api/batches` appears outside `adapters/orgatex`.** Without it IR-07 erodes the first time someone needs "just one call" |
| **O-2** non-authoritative | Every row carries `authoritative: false`; a schema test asserts the `cached_` prefix separation |
| **O-3** replace | A port reporting a shorter queue prunes the withdrawn batch; an MES status change overrides the cached one |
| **O-4** age from last success | Refresh, then fault, then refresh — `refreshedAt` is unchanged while the failure is recorded |
| **O-5** failure kinds | 5xx and an unroutable host both `UNREACHABLE`; a 404 is `REJECTED` with its status |
| **O-6** unknown status | Rejected as `MALFORMED`, not coerced |
| FR-31 | Full cycle: cache, fault, serve from cache, recover without restart |

### Defect found in the test setup

Two tests failed on the first run for the same underlying reason: **the dummies hold
module-level singleton state**, so faults leak between `buildApp()` instances within
a test process. A fault set by one test left the next test's first refresh failing
against an empty cache.

Harmless in production — the station talks to one long-lived dummy service — but it
is a real sharp edge for any future test. Fixed by resetting the scenario in
`beforeEach`, with a comment explaining why.

Worth recording rather than quietly patching: the next unit to test against the
dummies will hit it too.

### Gaps

- **An active batch pruned mid-weighing is not handled here.** ADR-3 records it as a
  risk; unit 007 must report rather than silently drop. Story `007/001` carries the
  edge case
- Recipe caching is bolt `010`; `cached_component` exists but is unused
