---
stage: test
bolt: 024-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Test Report: batch context

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** |

### ADR-3 open risk — now closed

A test deletes the active batch from the cache and asserts the station **reports**
`upstreamMissing: true` with a populated context and an audit event, rather than
silently dropping it. The flag clears if the batch returns.

This was carried as a named risk since bolt 009. It is the kind of thing that
otherwise surfaces as "the screen went blank mid-batch and nobody knows why".

### Coverage

Context exposed for the shell; survives a reopen of a file-backed database; absent
before selection.
