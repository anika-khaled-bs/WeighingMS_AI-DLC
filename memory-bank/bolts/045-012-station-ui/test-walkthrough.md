---
stage: test
bolt: 045-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Test Report: function keys and touch targets

### Result

| Gate | Result |
|------|--------|
| Tests | **47 passed / 47** |

### The acceptance criterion that is NOT met

**"Every interactive target ≥15 mm" is not asserted.** The CSS rule exists and is
applied globally, but 15 mm is a *physical* measure: jsdom performs no layout, so
`getBoundingClientRect` returns zeros, and a test against it would pass while
proving nothing — worse than no test.

A real measurement needs a browser at known DPI. **Owed at Step 28 (Playwright).**

Likewise the key-vs-button equivalence is true by construction — both call the
same handler — but is not asserted by a test.

### Unit 012-station-ui is complete in code. Its evidence is not.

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

