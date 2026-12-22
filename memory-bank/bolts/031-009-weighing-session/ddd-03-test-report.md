---
stage: test
bolt: 031-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Test Report: progression and quit

### Result

| Gate | Result |
|------|--------|
| Tests | **262 passed / 262** |

### The Step 23 run

**All five components weighed end to end**, with the scale switching from
`SCALE-3KG` to `SCALE-32KG` at component 4 — asserted as a sequence, not a label.

### Coverage

State reset on advance asserted explicitly (all four gaps return); quit writes no
record and leaves prior confirmations intact; **quit distinguished from re-tare**,
which the prototype cannot do.
