---
stage: model
bolt: 030-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Static Model: confirmation gating and the immutable record

Stories `003-confirm-within-tolerance`, `004-record-confirmed-weighing`.

**The product's core bolt.** See **ADR-7**.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| C-1 | Confirmation is a **conjunction** of every precondition | zone, identity, lot, container, tare, calibration, availability, stability |
| C-2 | Every unmet precondition is reported, not just the first | The operator needs to know everything that is wrong |
| C-3 | `near` does **not** permit confirmation | It is a colour cue; accepting it widens every band by 10% of target |
| C-4 | Re-evaluated **server-side at processing time** | A stale projection must not authorise |
| C-5 | Durable **before** acknowledgement | Telling an operator "confirmed" and losing it is the worst available failure |
| C-6 | Records are **immutable** (ADR-7) | DR-02 |
| C-7 | The recorded zone is never recomputed | An overridden record is out of tolerance; recomputation would print a falsehood |
