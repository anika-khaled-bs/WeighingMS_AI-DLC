---
id: 002-batch-eligibility
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-batch-eligibility

## User Story

**As a** production planner
**I want** the station to refuse batches that have not been released
**So that** nobody weighs against a recipe that is still being changed upstream

## Requirements

FR-02 · **BR-03** · D-06 · NFR-06

## Acceptance Criteria

- [ ] **Given** a batch with status `RELEASED`, **When** selected, **Then** it is accepted
- [ ] **Given** a batch with status `WEIGHING`, **When** selected, **Then** it is accepted — this is how an interrupted session is resumed (NFR-06)
- [ ] **Given** a batch with any other status, **When** selected, **Then** it is **refused with the reason stated in terms the operator can act on**
- [ ] **Given** a refusal, **When** shown, **Then** it names the batch's actual status and what status is required
- [ ] **Given** eligibility, **When** evaluated, **Then** it happens **server-side**; the UI only renders the answer

## UI/UX Impact

Refusal messaging on view 1. **The prototype permits selecting `QUEUED` batches — that behaviour is explicitly rejected** (D-06) as contrary to BR-03. This is a case where the prototype is wrong and the brief governs.

## API Dependencies

`003-orgatex-integration` story 001 for status.

## Test Expectations

- A table test over every status, asserting accept or refuse with the exact reason
- **A test asserting `QUEUED` is refused** — the deliberate divergence from the prototype, which needs a test or it will be "fixed" back
- A test that `WEIGHING` is accepted, proving resume works
- A test that the eligibility decision is not reachable from client code

## Technical Notes

- Only `RELEASED` and `WEIGHING` are selectable (D-06). `WEIGHING` is included **solely** to make NFR-06 satisfiable — without it, an interrupted batch could never be reopened
- Refusal reasons are typed values, not free text, so the UI can translate them (NFR-11)
- Deciding this server-side matters: a client-side rule can be bypassed by calling the API directly

## Dependencies

### Requires
- 001-display-batch-queue

### Enables
- 003-select-batch-by-scan, 004-select-batch-by-touch

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Status changes between render and selection | Re-checked at selection; the stale render does not authorise |
| Batch is `WEIGHING` **on another station** | Refused — concurrent weighing of one batch is an open question for FCI, so fail closed |
| Batch released but with no recipe | Refused as a data error naming the missing recipe |
| Batch already complete | Refused as complete, not as unreleased — different operator action |

## Out of Scope

- Changing batch status in OrgaTEX (C-02)
