---
stage: test
bolt: 032-009-weighing-session
created: 2026-12-22T23:55:00Z
---

## Test Report: over-dose response

### Result

| Gate | Result |
|------|--------|
| Tests | **134 passed / 134** (shared) · **307 passed / 307** (api) |
| Typecheck · Lint | clean |

### D-13, pinned by tests

Both conventions are asserted, so the decision is visible in the suite rather
than buried in a constant:

| Reading | State | `above-tolerance-max` ✅ | `above-target` |
|---|---|---|---|
| 94.2 g | accepted | **0.0 g** | 0.2 g |
| 94.4 g | accepted | **0.0 g** | 0.4 g |
| 96.4 g | over | **1.9 g** | 2.4 g |

The 94.4 g row is the one that decided it: under the prototype's reading a
weighing the station has just *accepted* still reports a surplus.

### Coverage

Over-dose state detected independently of the convention; confirmation refused
while over; recovery to in-tolerance re-enables it; the figure asserted at 1.9 g
through the full stack in `weighing-session.test.ts`.

### Still open — A-08

**No compensation is suggested, and that is deliberate.** Recorded in
`docs/evidence/STEP-24-overshoot-decision.md` with the three questions FCI needs
to answer. Not a gap in this bolt; a decision that is not ours.
