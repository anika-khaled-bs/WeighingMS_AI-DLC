---
stage: test
bolt: 018-005-scanner-integration
created: 2026-12-22T23:00:00Z
---

## Test Report: scanner degradation

### Result

| Gate | Result |
|------|--------|
| Tests | **306 passed / 306** in `packages/api` (19 new) |
| Typecheck · Lint | clean |

### The tests that defend the bounded concession

**Manual entry is refused while the scanner works** (`FALLBACK_NOT_AVAILABLE`).
Someone will eventually find that inconvenient during a demo; removing the gate now
fails the suite.

**The two login methods are distinguishable in the trail** — a test asserts the
sequence `['badge+pin', 'manual+pin']`, so a batch's evidentiary weight is visible
rather than assumed.

**Throttled at three attempts, not five**, asserted directly.

### Coverage

Availability transitions audited once each way; touch selection permitted even with
a healthy scanner; manual entry withdrawn on recovery; the PIN never waived; unknown
operator id indistinguishable from a wrong PIN; no credential material in the trail;
the badge path unaffected by the fallback existing.

### Unit 005-scanner-integration is complete.
