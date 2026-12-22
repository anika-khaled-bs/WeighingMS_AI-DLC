---
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Batch Management

## Purpose

Decide **which batch is being weighed**, and govern its lifecycle from selection to completion — including
refusing batches that are not eligible, and resuming an interrupted session after a restart.

## Scope

### In Scope

- Batch queue projection: which batches appear, in what order, with what status
- **Selection eligibility** — `RELEASED` and `WEIGHING` only, per **D-06**, with a stated refusal reason
- Selection by batch-card scan or by touch (FR-03)
- Batch context projection: batch · order · machine · fabric/lot · shade · component count
- Batch weighing lifecycle and status transitions
- Batch completion when no component remains pending (FR-25)
- Resumption of an interrupted batch after power loss (NFR-06)

### Out of Scope

- Fetching the queue from OrgaTEX — `003-orgatex-integration`
- The recipe and its components — `008-recipe-and-materials`
- Per-component weighing and progression — `009-weighing-session`
- Posting consumption — `003-orgatex-integration`

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-01 | Display the OrgaTEX batch queue | Must |
| FR-02 | Reject selection of a batch not released | Must |
| FR-03 | Select a batch by scan or touch | Must |
| FR-04 | Display batch context | Must |
| FR-25 | Complete the batch | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `Batch` | A dye lot to be weighed | batch id, order, machine, fabric, fabric lot, shade, component count, status |
| `BatchStatus` | Lifecycle state | `QUEUED` \| `RELEASED` \| `WEIGHING` \| `WEIGHED` \| other, from OrgaTEX |
| `SelectionDecision` | Permit or refuse, with reason | batch id, permitted, reason |
| `BatchContext` | What the top bar shows | batch, order, machine, shade |
| `ActiveBatch` | The batch currently being weighed at this station | batch id, started-at, operator id |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `listQueue` | Queue projection for the operator | — | `Batch[]` |
| `evaluateSelection` | May this batch be selected? | batch id | `SelectionDecision` |
| `selectBatch` | Begin or resume weighing | batch id, session | `ActiveBatch` \| refusal |
| `getContext` | Batch context for the shell | batch id | `BatchContext` |
| `completeBatch` | Close the batch when all components are done | batch id | completion summary |
| `resumeActive` | Restore the active batch after restart | — | `ActiveBatch` \| none |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **6** |
| Must | 6 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-display-batch-queue** — to see the batches waiting for me with their current status — *Must* — ✅ GENERATED
- [ ] **002-batch-eligibility** — the station to refuse batches that have not been released — *Must* — ✅ GENERATED
- [ ] **003-select-batch-by-scan** — to start a batch by scanning its work card — *Must* — ✅ GENERATED
- [ ] **004-select-batch-by-touch** — to start a batch by touching its row in the queue — *Must* — ✅ GENERATED
- [ ] **005-batch-context** — the batch I am working on named on screen at all times — *Must* — ✅ GENERATED
- [ ] **006-complete-batch** — the station to close the batch once every component is weighed and show me the summary — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 001 weighing-kernel | Quantity totals in the completion summary |
| 003 orgatex-integration | Source of the cached queue and batch headers |
| 005 scanner-integration | Batch-card selection |
| 010 audit-and-traceability | Selection, start and completion are audited |

### Depended By

| Unit | Reason |
|------|--------|
| 008 recipe-and-materials | Recipe is loaded for the selected batch |
| 009 weighing-session | A session exists only for an active batch |
| 012 station-ui | Queue view, batch context, completion view |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| OrgaTEX *(via unit 003)* | Batch queue and status | High — status enum unconfirmed (pin Q10) |

---

## Technical Context

### Suggested Technology

Domain layer over the OrgaTEX cache; no direct device or wire access.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| OrgaTEX cache | Internal | Read through unit 003's port |
| Station UI | API | HTTP JSON |

### Data Storage

| Data | Type | Retention |
|------|------|-----------|
| Batch headers | Cache, via unit 003 | Never authoritative (DR-03) |
| `ActiveBatch` | SQLite — **WeighingMS-mastered** | Survives restart; retained for audit |

---

## Constraints

- **D-06** — only `RELEASED` and `WEIGHING` batches are selectable. `WEIGHING` is included so an interrupted
  session can be resumed (NFR-06).
- **BR-03/FR-02** — refusal must state the reason. A greyed-out row that says nothing is not a refusal; the
  operator needs to know whether to call the planner or pick a different batch.
- Batch data is an OrgaTEX **cache** and never authoritative (C-01, DR-03). Only weighing status is written
  back (IR-06).
- Completion is derived, never asserted: a batch is complete when no component remains pending
  (BR-P5), and the summary is computed from confirmed records.
- An unknown status from OrgaTEX is refused rather than guessed at.

---

## Success Criteria

### Functional

- [ ] Queue renders the four seed batches with correct statuses
- [ ] B-24187 (`WEIGHING`) is selectable and resumes at the in-progress component
- [ ] B-24188, B-24190, B-24191 (`QUEUED`) are **refused with a stated reason**
- [ ] A batch-card scan selects the matching batch; an unknown card is refused with a reason
- [ ] Batch context appears in the top bar for the active batch
- [ ] Completion fires only when every component is confirmed, with a computed summary

### Non-Functional

- [ ] Selection to recipe displayed within 3 s online (NFR-02)
- [ ] Active batch survives a power cut and resumes correctly (NFR-06)

### Quality

- [ ] Eligibility rule has explicit test cases for every status value, including unknown
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-007-1 | DDD | Model the batch aggregate and status lifecycle; **ADR on cache-backed selection** |
| bolt-007-2 | DDD | Eligibility rule and refusal reasons (D-06) |
| bolt-007-3 | DDD | Selection by scan and by touch; active-batch persistence and resume |
| bolt-007-4 | DDD | Completion transition and summary computation |

---

## Notes

**This is where the prototype is explicitly rejected.** Its queue highlights a selected row and invites
*"Or touch a row below"* (line 454), implying any row may be chosen — including the three `QUEUED` batches.
BR-03/FR-03 forbid that, and D-06 settles it. The UI must show queued batches as **visible but refused**, not
hidden: the operator needs to see that work is coming without being able to start it early.

Note also that the prototype's queue is entirely **unwired markup** — no row carries a click handler and the
script never queries the table (Finding 2.1). There is no reference behaviour for selection at all. Every
rule in this unit comes from requirements.
