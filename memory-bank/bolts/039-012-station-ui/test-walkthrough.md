---
stage: test
bolt: 039-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Test Report: station shell and status strip

### Result

| Gate | Result |
|------|--------|
| Tests | **47 passed / 47** in `packages/web` |
| Typecheck · Lint | clean |
| Live | verified against the running station |

### Coverage

Rule 5 scan across all source files; the B5 guard; the positive check that the UI
really calls the API.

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

