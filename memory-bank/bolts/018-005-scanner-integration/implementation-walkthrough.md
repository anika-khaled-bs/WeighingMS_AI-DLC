---
stage: implement
bolt: 018-005-scanner-integration
created: 2026-12-22T23:00:00Z
---

## Implementation Walkthrough: scanner degradation

### Three grades of fallback, not one flag

`touch-selection` is **always permitted** — FR-03 allows scan *or* touch, so it is
the second supported input method rather than a concession. Collapsing it into a
generic "degraded mode" would have obscured that.

`manual-credential-entry` and `manual-verification` are permitted only while the
device is actually down.

### The gate is the whole design

`manualEntryPermitted` is derived from live device state, not a setting. Without
it the manual path becomes the convenient default — faster than finding a badge —
and the second factor is lost permanently rather than during an outage.

### Health updates from real traffic

A scan arriving at all proves the device is alive, so `scanExpecting` marks it
available. Polling alone would lag behind reality.

### Security note

`loginWithOperatorId` keeps every protection the badge path has — timing
equalisation on unknown ids, a single generic refusal, no credential material in
the trail — and adds harder throttling. The PIN is never waived: on this path it is
the only real factor.
