---
stage: test
bolt: 023-007-batch-management
created: 2026-12-22T20:10:00Z
---

## Test Report: selection

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** |

### Coverage

| Invariant | Notable |
|---|---|
| **S-1** | Scan and touch asserted to produce **identical resulting state**, field by field |
| **S-3** | A batch selectable in the rendered view, then changed upstream, is refused at selection — the stale render does not authorise |
| **S-4** | A second selection while active is refused with `ANOTHER_BATCH_ACTIVE` |
| | A released batch with **no cached recipe** is refused distinctly as `NO_RECIPE` — a different problem with a different owner |
