---
stage: test
bolt: 016-004-scale-integration
created: 2026-12-22T18:30:00Z
---

## Test Report: scale unavailable

### Result

| Gate | Result |
|------|--------|
| Tests | **136 passed / 136** (6 new) |

### Coverage

| Invariant | Notable |
|---|---|
| **U-1** | **`latest()` asserted `undefined` after the fault.** The single most important test in the bolt |
| **U-2** | Confirmation refused with no reading at all, before anything has ever arrived |
| **U-3** | Exactly one `DEVICE_UNAVAILABLE` event across 1.5 s of silence |
| Distinctness | Disconnected, uncalibrated, over-range and unstable each asserted as their own blocking reason |

### Unit 004-scale-integration is complete.
