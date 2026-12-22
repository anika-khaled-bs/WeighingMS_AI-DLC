---
stage: test
bolt: 011-003-orgatex-integration
created: 2026-12-22T17:37:00Z
---

## Test Report: consumption write-back

### Result

| Gate | Result |
|------|--------|
| Tests | **82 passed / 82** (5 new here) |
| Typecheck · Lint | clean |

### Coverage

| Invariant | Notable |
|---|---|
| **P-3** no double count | Posted, then re-enqueued and drained again — the MES holds **one** record. The single most important assertion in the bolt: duplicate consumption corrupts stock, and a crash between post and acknowledgement is the normal route |
| **P-2** | The same key enqueues once |
| **P-4** | `23.980 kg` asserted on the raw stored payload, not the parsed object |
| Audit | Both `SYNC_QUEUED` and `CONSUMPTION_POSTED` recorded |
