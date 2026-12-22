---
stage: model
bolt: 031-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Static Model: progression and quit

Stories `005-component-progression`, `006-quit-active-component`.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| P-1 | The next **pending** component in MES sequence becomes active | FR-24 |
| P-2 | Per-component state **resets** on advance | A carried-over verification would let the next component be weighed without its own identity check |
| P-3 | Quit writes **no record** | Nothing was confirmed — that is its value |
| P-4 | Quit ≠ re-tare | The prototype binds both to one `reset()` and cannot distinguish them |
