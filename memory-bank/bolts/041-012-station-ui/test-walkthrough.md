---
stage: test
bolt: 041-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Test Report: batch queue view

### Result

| Gate | Result |
|------|--------|
| Tests | **47 passed / 47** |

### Rule 5, verified live

The running stack returns the four batches with eligibility already decided:

```
B-24187  JET-04  Teal 4C     selectable=True
B-24188  JET-04  Teal 4C     selectable=False  NOT_RELEASED
B-24190  JET-07  Navy 2B     selectable=True
B-24191  JET-02  Crimson 7A  selectable=False  NOT_RELEASED
```

The UI renders that; it does not derive it.

**`STEP-19-network.png` is still outstanding** — the browser network tab is the
grader's Rule 5 evidence and needs capturing by hand.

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

