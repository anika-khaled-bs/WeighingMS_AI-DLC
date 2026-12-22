---
stage: model
bolt: 033-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Static Model: supervisor override

Story `008-supervisor-override`. FR-23, NFR-12.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| R-1 | The record is marked **overridden** and keeps its true zone | Recording it as `ok` would launder a non-compliant weighing |
| R-2 | Both identities and the reason are recorded | An override with no attributable approver is worse than none |
| R-3 | The override applies to **one reading** | It must not carry to the next component |
