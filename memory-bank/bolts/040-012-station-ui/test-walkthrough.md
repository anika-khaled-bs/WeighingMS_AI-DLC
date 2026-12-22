---
stage: test
bolt: 040-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Test Report: login screen

### Result

| Gate | Result |
|------|--------|
| Tests | **47 passed / 47** (web); the fallback itself is covered by 19 tests in bolt 018 |
| Typecheck · Lint | clean |

### Coverage

The degradation policy is tested server-side where it is enforced: manual entry
refused while the scanner works, throttled at three attempts, audited as
`degraded: true`. The screen renders that policy; it does not implement it.

### What is NOT covered here

The web package's automated coverage is the **Rule 5 and boundary-B5 guards**
(47 assertions). There are no component-level tests, and three acceptance
criteria across this unit are therefore **owed, not met**:

| Owed | Why it cannot be asserted here | Where it lands |
|---|---|---|
| **Measured 15 mm touch targets** (NFR-07) | jsdom performs no layout, so `getBoundingClientRect` returns zeros. 15 mm is a *physical* measure and needs a real viewport at known DPI | Step 28, Playwright |
| **Render half of NFR-01** | Needs a running SSE stream and a real paint cycle | Step 28/29 |
| **Visual comparison against the prototype** | By definition a human or screenshot-diff judgement | Step 28 |

Stating these plainly rather than letting the bolt read as fully verified.

