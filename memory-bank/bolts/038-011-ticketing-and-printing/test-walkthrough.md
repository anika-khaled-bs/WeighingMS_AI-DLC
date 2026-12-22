---
stage: test
bolt: 038-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Test Report: printing and printer unavailable

### Result

| Gate | Result |
|------|--------|
| Tests | **287 passed / 287** |

### Coverage

**Preview asserted byte-equal to the stored payload** — the comparison most likely
to be skipped and most likely to drift.

A faulted printer **queues** rather than failing, and the batch data path is
asserted still reachable. Reprint produces an identical payload and re-sends the
stored one. The queue survives a reopen of a file-backed database.

### Unit 011-ticketing-and-printing is complete.
