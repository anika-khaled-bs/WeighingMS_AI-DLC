---
stage: test
bolt: 014-004-scale-integration
created: 2026-12-22T18:30:00Z
---

## Test Report: tare and re-tare

### Result

| Gate | Result |
|------|--------|
| Tests | **136 passed / 136** (5 new) |

### Coverage

Zeroing against a 214 g load; `TARE_APPLIED` vs `RE_TARE` asserted as **different**
event types; refusal on a disconnected scale; refusal while pouring.

### Defect found in the Dummy Scale

A freshly connected scale reported **unstable** until six ticks had passed, so a
tare on an empty pan was refused. An idle scale with nothing on it is stable — that
is its resting state. `#settledTicks` now starts at the settled threshold.

Found only because the station tried to tare before pouring, which no dummy-only
test had done. Worth noting: the dummies are tested in isolation, and some of their
bugs are only visible from the consumer side.
