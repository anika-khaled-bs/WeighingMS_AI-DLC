---
stage: test
bolt: 015-004-scale-integration
created: 2026-12-22T18:30:00Z
---

## Test Report: calibration and capability registry

### Result

| Gate | Result |
|------|--------|
| Tests | **136 passed / 136** (9 new) |

### Coverage

Both scales loaded with capacity and resolution; all five seed components routed;
no-suitable-scale reported rather than guessed; calibration blocking with
`inCalibration: false, connected: true` asserted **together**, so the two states
cannot be conflated.

**The switch test asserts the stream SOURCE changed**, not just the label — Workbook
Step 21. Asserting the label alone would pass even if the station kept streaming
from the wrong instrument, which looks entirely plausible on screen.
