---
id: 008-supervisor-override
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: should
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 008-supervisor-override

## User Story

**As a** shift supervisor
**I want** to authorise accepting a weighing that falls outside tolerance
**So that** production can continue on a judgement call, with my name permanently attached to it

## Requirements

**FR-23** · FR-20 · NFR-12 · NFR-13 · DR-02

## Acceptance Criteria

- [ ] **Given** an out-of-tolerance reading, **When** an override is requested, **Then** **supervisor badge and PIN are required** before anything is recorded
- [ ] **Given** valid supervisor credentials and a reason, **When** supplied, **Then** the reading is confirmed and the record is marked **overridden**
- [ ] **Given** an override, **When** recorded, **Then** it stores the **supervisor's identity, the operator's identity, the reason, and the deviation from tolerance**
- [ ] **Given** an override, **When** the batch completes, **Then** the summary and the ticket report it as overridden — **never as within tolerance**
- [ ] **Given** an override request without credentials, **When** submitted, **Then** it is refused and no record is written
- [ ] **Given** an override, **When** granted, **Then** it applies to **that reading only** and does not persist to later components

## UI/UX Impact

**The prototype gives no reference behaviour** — its Override button only sets the text `OVERRIDE REQUESTED — AWAITING SUPERVISOR` (lines 824–826) and does nothing further. The real flow is designed here: a credential prompt that cannot be dismissed into a half-authorised state.

## API Dependencies

`006-operator-identity` story 003 (supervisor step-up).

## Test Expectations

- Override with valid supervisor credentials: record written and marked overridden
- Override with operator credentials: refused
- Override with no reason: refused
- **A test that the completion summary and ticket both report overridden status** — the place where an override would most plausibly be laundered into looking normal
- A test that the override does not carry to the next component
- An audit test asserting both identities, the reason and the deviation

## Technical Notes

- **Security — an override is a deliberate, attributable exception to the product's core safety rule.** Its value depends entirely on being attributable: an override without a named approver and a recorded reason is worse than no override, because it creates a compliant-looking record of a non-compliant weighing.
- Scoped to **one reading**. A persistent elevated state would let an operator override every remaining component after a supervisor walked away.
- The overridden flag must propagate to the summary, the ticket and the OrgaTEX posting. Suppressing it anywhere is a correctness failure, not a cosmetic one.
- `should` priority, not `must`: the station is usable without it, and FR-23 is a *Should* in the approved requirements.

## Dependencies

### Requires
- 007-over-dose-response, 006/003-supervisor-step-up, 004-record-confirmed-weighing

### Enables
- Complete audit coverage; honest ticket and summary reporting

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Supervisor is the logged-in operator | Permitted but **audited as self-authorisation** — visible rather than blocked, since on a night shift it may be the only option |
| Override of an **under**-tolerance reading | Supported — under-dose needs override too, not only over-dose |
| Prompt abandoned | No record written; the reading stays unconfirmed |
| Weight changes between request and authorisation | **Re-evaluated**; the authorised value is the one recorded, not the one shown when the prompt opened |
| Several overrides in one batch | Each requires its own step-up; all are reported |
| Override while the scale is unavailable | Refused — an unmeasured value cannot be overridden into existence |

## Out of Scope

- Supervisor notification or escalation workflow
- Approval limits or thresholds per role
