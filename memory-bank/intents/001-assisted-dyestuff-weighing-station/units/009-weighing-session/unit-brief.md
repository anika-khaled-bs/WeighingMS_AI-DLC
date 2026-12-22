---
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Weighing Session

## Purpose

**The weighing station as a domain, not a screen.** Own the act of weighing one batch: progression through
components, what the operator is being asked to dispense, whether a reading may be confirmed, what is
recorded when it is, and what happens when it cannot be.

This unit holds the two rules that must never live in the browser: *a disabled button is an affordance, not
a rule*, and *a confirmed record is immutable*.

## Scope

### In Scope

- The weighing session aggregate for one active batch
- Component progression — **first still-pending component in recipe order** (BR-P4)
- Target and still-to-weigh presentation values (FR-16, FR-17)
- **Server-side confirmation gating** — the tolerance band is re-evaluated on confirm (FR-20)
- `WEIGHING_RECORD` creation, append-only, immutable once confirmed (DR-02)
- Quit semantics for the active component (FR-21)
- Over-dose detection and the defined response (FR-22) — *pending Step 24*
- Applying a supervisor override to a refused reading (FR-23)

### Out of Scope

- Evaluating the tolerance band — `001-weighing-kernel` computes; this unit decides what to do
- Reading the weight — `004-scale-integration`
- Granting override authority — `006-operator-identity`
- Writing the audit entry — `010-audit-and-traceability`
- Posting to OrgaTEX — `003-orgatex-integration`
- Printing — `011-ticketing-and-printing`

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-16 | Display the target | Must |
| FR-17 | Display still-to-weigh | Must |
| FR-20 | Permit confirmation only within tolerance | Must |
| FR-21 | Quit the active component | Must |
| FR-22 | Detect over-dose and present the defined response | Must |
| FR-23 | Supervisor override of a tolerance failure | Should |
| FR-24 | Progress through components in sequence | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `WeighingSession` | One batch being weighed | session id, batch id, operator id, started-at, state |
| `ComponentProgress` | Per-component state within the session | component, state (`pending` \| `active` \| `done`), confirmed record ref |
| `WeighingRecord` | **Immutable** record of one confirmed component | batch, component, target, actual, tolerance result, lot, container, tare, scale, operator, confirmed-at |
| `Correction` | A new record superseding an earlier one | original record ref, reason, new record |
| `OverrideApplication` | An override applied to a refused reading | record ref, step-up ref, reason |
| `OverDoseResponse` | What the system proposes after an overshoot | surplus, proposal — *shape pending Step 24* |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `startSession` | Begin or resume weighing a batch | batch id, session | `WeighingSession` |
| `activeComponent` | What is being dispensed now | session | `ComponentProgress` |
| `evaluateReading` | Zone + remaining for the live value | session, reading | `ToleranceResult`, remaining |
| `confirm` | **Re-check band, then record** | session, reading | `WeighingRecord` \| typed refusal |
| `quitComponent` | Abandon the active component | session | new active component |
| `applyOverride` | Confirm a refused reading under authority | session, reading, step-up | `WeighingRecord` + `OverrideApplication` |
| `advance` | Select the next pending component | session | `ComponentProgress` \| batch complete |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **8** |
| Must | 7 |
| Should | 1 |
| Could | 0 |

### Stories

- [ ] **001-display-target** — the target quantity for the active component shown next to the live weight — *Must* — ✅ GENERATED
- [ ] **002-display-still-to-weigh** — to see how much is still to go as I pour — *Must* — ✅ GENERATED
- [ ] **003-confirm-within-tolerance** — to confirm a component only when the weight is actually acceptable — *Must* — ✅ GENERATED
- [ ] **004-record-confirmed-weighing** — each confirmed weighing stored permanently and unchangeably — *Must* — ✅ GENERATED
- [ ] **005-component-progression** — the station to move me to the next component automatically once one is confirmed — *Must* — ✅ GENERATED
- [ ] **006-quit-active-component** — to abandon the component I am part-way through — *Must* — ✅ GENERATED
- [ ] **007-over-dose-response** — a clear response when I pour past the tolerance limit — *Must* — ✅ GENERATED
- [ ] **008-supervisor-override** — to authorise accepting a weighing that falls outside tolerance — *Should* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 001 weighing-kernel | Tolerance evaluation, remaining, surplus arithmetic |
| 004 scale-integration | The live reading being confirmed |
| 006 operator-identity | Operator attribution and override authority |
| 007 batch-management | The active batch; completion is reported to it |
| 008 recipe-and-materials | The component, its target, tolerance, lot, container, tare |
| 010 audit-and-traceability | Every confirm, override and correction is audited |

### Depended By

| Unit | Reason |
|------|--------|
| 011 ticketing-and-printing | Ticket content comes from confirmed records |
| 012 station-ui | The weigh view |

### External Dependencies

None directly — all external access is reached through units 003, 004, 005.

---

## Technical Context

### Suggested Technology

Domain aggregate with an append-only record store. **No `UPDATE` path** on a confirmed `WEIGHING_RECORD` —
enforced in the data layer, not left to caller discipline.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Station UI | API | HTTP JSON for commands; SSE for live state |
| Other units | Internal | Function calls |

### Data Storage

| Data | Type | Retention |
|------|------|-----------|
| `WEIGHING_RECORD` | SQLite, `TEXT` quantities — **WeighingMS-mastered** | ≥ 5 years (DR-01) |
| Session and progress | SQLite | Survives restart (NFR-06) |
| Corrections, overrides | SQLite, append-only | ≥ 5 years |

---

## Constraints

- **Confirmation is re-evaluated server-side.** The UI's disabled button is an affordance; this unit is the
  rule (Finding 8.1, boundary B5). A confirm request for an out-of-band reading is refused even if the
  client sent it.
- **DR-02 — records are immutable once confirmed.** There is no edit path. A correction is a **new record**
  referencing the original, and both survive.
- **NFR-05 — durable before acknowledged.** The record is committed locally *before* the operator is told it
  succeeded; the OrgaTEX post happens afterwards, asynchronously. The operator never waits on the network,
  and the network can never lose a record the operator believes is saved.
- Progression is **first still-pending component in recipe order**, not "the next one along" — so a skipped
  component returns to the pool rather than being lost (BR-P4, prototype lines 818–821).
- **FR-22 is blocked.** The over-dose response cannot be specified until Step 24 decides what surplus
  compensation means. Build detection and the refusal; leave the response behind one seam.
- Override must never silently widen the band. It records that a reading **outside** tolerance was accepted,
  under whose authority and for what reason — it does not reclassify the reading as in-tolerance.

---

## Success Criteria

### Functional

- [ ] All five Workbook Step 22 cases behave correctly end-to-end: 93.4 refuse · 93.5 confirm · 94.0 confirm
      · 94.5 confirm · 94.6 refuse
- [ ] A confirm request for an out-of-band reading is refused **by the API**, not only by the UI
- [ ] A confirmed component cannot be reopened or edited by any route
- [ ] Progression reaches all five seed components and then reports the batch complete
- [ ] A skipped component returns to pending and is offered again
- [ ] Override records an out-of-tolerance acceptance with authority and reason, and is audited

### Non-Functional

- [ ] Confirmed record survives an immediate power cut with zero loss (NFR-05)
- [ ] Session resumes at the in-progress component after restart (NFR-06)

### Quality

- [ ] Boundary cases are **explicit test cases**, not sampled values
- [ ] A test proves no `UPDATE` path exists on a confirmed record
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-009-1 | DDD | Model the session aggregate and `WEIGHING_RECORD`; **ADR on immutability and corrections (DR-02)** |
| bolt-009-2 | DDD | Progression rule and active-component state |
| bolt-009-3 | DDD | Server-side confirmation gating and durable recording |
| bolt-009-4 | DDD | Quit, override application, and the over-dose seam |

---

## Notes

This unit is deliberately the most-dependent in the decomposition. That is what an orchestration aggregate
is: it coordinates six units and **re-implements none of them**. If logic that belongs to the kernel, the
scale or the recipe starts appearing here, the decomposition has failed.

**Two blockers to respect before building:**

1. **FR-22** — the prototype's surplus compensation panel is entirely static markup with no algorithm
   (Finding 10.4). Its two rows imply a proportional rescale of remaining components, but that is a shape
   inferred from two hard-coded literals. A-08 is the brief's highest-risk assumption and the prototype's own
   notes call this *"deliberately a guess."* **Step 24.**
2. **Surplus arithmetic** — the prototype computes `actual − target` (line 771); the brief §16 glossary says
   `actual − (target + tol)`. For Yellow RGB at 96.4 g that is 2.4 g versus 1.9 g. **Step 24.**

**FR-23 has no reference behaviour.** The prototype's override button sets one status string and leaves the
confirm button disabled (Finding 10.6). Nothing about authority, logging or effect is demonstrated. Build it
from FR-23 and NFR-12, not from the UI.
