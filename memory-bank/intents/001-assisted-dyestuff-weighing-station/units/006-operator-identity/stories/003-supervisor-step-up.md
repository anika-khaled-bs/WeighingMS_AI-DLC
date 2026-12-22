---
id: 003-supervisor-step-up
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-supervisor-step-up

## User Story

**As a** shift supervisor
**I want** privileged actions to require my own credentials at the moment they are used
**So that** an override is traceable to me personally, and an operator cannot authorise their own exception

## Requirements

FR-23 · FR-28 · **NFR-12** · NFR-13 · D-05

## Acceptance Criteria

- [ ] **Given** an operator attempts a privileged action, **When** it is attempted, **Then** supervisor credentials are demanded — badge **and** PIN, the same two factors as login
- [ ] **Given** valid supervisor credentials, **When** supplied, **Then** the action is authorised **once** and the elevation does not persist beyond it
- [ ] **Given** an operator supplying their own non-supervisor credentials, **When** submitted, **Then** authorisation is refused
- [ ] **Given** any step-up, **When** it occurs, **Then** the audit records **the supervisor's identity, the operator's identity, the action, and the reason** — a step-up with no attributable approver is worthless
- [ ] **Given** a failed step-up, **When** it fails, **Then** the attempt is audited and the original action does not proceed
- [ ] **Given** no network, **When** a step-up is needed, **Then** it is verifiable locally (NFR-03)

## UI/UX Impact

**No reference behaviour in the prototype** — its Override button only sets the text `OVERRIDE REQUESTED — AWAITING SUPERVISOR` (lines 824–826) and does nothing else. The real flow is designed here: a prompt that cannot be dismissed into a half-authorised state.

## API Dependencies

`005-scanner-integration` for badge scans. Local credential store only.

## Test Expectations

- Valid supervisor step-up authorises exactly one action; a second attempt re-prompts
- Operator credentials refused
- **An audit test asserting both identities and the reason are recorded**
- A failed step-up leaves the action un-performed
- An offline step-up test

## Technical Notes

- **Security — step-up must not become a session upgrade.** The elevation is scoped to one action and expires immediately. A lingering elevated session would let an operator perform further overrides after a supervisor walked away, which is the exact failure NFR-12 exists to prevent.
- A badge alone cannot satisfy this: it is a bearer token, and a supervisor's badge left on a bench would authorise anything. Both factors, every time (D-05).
- The authorisation decision is a **single function** consulted by every privileged action, so a new privileged action cannot accidentally ship unguarded.
- Reason capture is mandatory, not optional — an override without a recorded reason gives an auditor nothing.

## Dependencies

### Requires
- 001-operator-login, 005/002-scan-classification

### Enables
- 009 supervisor override of a tolerance failure, 010 audit trail completeness

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Supervisor is also the logged-in operator | Permitted but **explicitly audited as self-authorisation** — visible rather than blocked, since on a night shift it may be the only option |
| Step-up prompt abandoned | Action cancelled; nothing partially applied |
| Credentials valid but role insufficient | Refused, naming the required role |
| Two privileged actions in succession | Each requires its own step-up |
| Supervisor badge scanned without PIN | Refused — no badge-only path exists |

## Out of Scope

- Role administration
- Delegation or temporary privilege grants
