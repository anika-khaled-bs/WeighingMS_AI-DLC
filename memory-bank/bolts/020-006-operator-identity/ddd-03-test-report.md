---
stage: test
bolt: 020-006-operator-identity
created: 2026-12-22T19:05:00Z
---

## Test Report: session persistence

### Result

| Gate | Result |
|------|--------|
| Tests | **170 passed / 170** |

### Coverage

| Invariant | Notable |
|---|---|
| **S-1** | **A real file-backed database, closed and reopened**, with the session restored. An in-memory implementation would pass every other test |
| **S-2** | Idle timeout ends the session and audits it as a logout with the reason |
| **S-3** | Covered in bolt 021: after a step-up the session role is still `operator` |
| **S-4** | A second login ends the first with `replaced-by-new-login` |
