---
stage: design
bolt: 016-004-scale-integration
created: 2026-12-22T18:02:00Z
---

## Technical Design: scale unavailable

Detection by sample-arrival timeout (2 s, ~40 missed samples at 20 Hz) rather than a
heartbeat. If samples stop the instrument is gone, and this costs no extra traffic.

A dropped stream and a dead instrument are treated identically, and should be: both
mean the station can no longer see a weight.
