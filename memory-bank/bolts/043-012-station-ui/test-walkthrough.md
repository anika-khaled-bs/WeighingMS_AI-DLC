---
stage: test
bolt: 043-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Test Report: readout and tolerance band

### Result

| Gate | Result |
|------|--------|
| Tests | **47 passed / 47** |

### NFR-01 status, stated precisely

- **Transport half: measured and asserted** at p95 ≤ 100 ms (bolt 013, against
  the real dummy over a real socket).
- **Render half: instrumented and displayed, NOT asserted.** The figure is on
  screen for Step 28 to capture; no test fails if it regresses.

So **NFR-01 is not yet proven end to end.** Half of it is.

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

