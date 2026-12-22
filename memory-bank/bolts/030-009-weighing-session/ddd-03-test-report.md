---
stage: test
bolt: 030-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Test Report: confirmation gating and the immutable record

### Result

| Gate | Result |
|------|--------|
| Tests | **262 passed / 262** |

### The test that proves boundary B5

**A direct call to the domain with an out-of-tolerance reading is refused.** This is
the path someone with the network tab open would take, and it is refused by the
same rule that disables the button. The UI's disabled state is a convenience, not
the control.

Also: a reading that leaves tolerance **after the view was rendered** is refused at
processing time, so the stale projection does not authorise.

### Coverage

All four material gaps reported together; `SCALE_UNCALIBRATED` distinguished;
`near` refused; UPDATE and DELETE both throw; a value asserted unchanged after a
refused update; durability across a reopen.
