---
id: 002-session-persistence
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-session-persistence

## User Story

**As a** dyehouse operator
**I want** my session to survive a station restart and to end when I am done
**So that** a power blip in the middle of a batch does not cost me the work, and the next person does not weigh under my name

## Requirements

FR-28 · NFR-06 · NFR-12 · NFR-13

## Acceptance Criteria

- [ ] **Given** a logged-in operator, **When** the station restarts, **Then** the session is restored and the active batch resumes with confirmed components intact (NFR-06)
- [ ] **Given** a logged-in operator, **When** they log out, **Then** the session ends and the station returns to the login state
- [ ] **Given** an idle session, **When** the configured idle period elapses, **Then** it ends automatically — an unattended logged-in terminal breaks NFR-12
- [ ] **Given** a restored session, **When** audited, **Then** the restore is recorded as its own event, distinct from a fresh login
- [ ] **Given** an active session, **When** the operator chip is viewed, **Then** it shows who is logged in and their role

## UI/UX Impact

The operator chip in the persistent top bar, present in all three views. On resume, the station must return to **where the operator was** — dumping them at the batch queue mid-batch would be a usability failure and risks a double-weigh.

## API Dependencies

None external. Local session store in SQLite.

## Test Expectations

- **Restart mid-batch, assert resume to the same component** with prior confirmations intact
- Idle timeout test
- Logout clears session state completely
- Distinct audit events for login, restore and logout

## Technical Notes

- Session state is persisted because NFR-06 requires resuming an interrupted session, and the operator identity is part of what must be resumed — otherwise resume would attribute work to nobody
- Idle timeout is configuration; the right value is a floor decision FCI has not made, so it must not be a constant
- **Session tokens are never logged** (`coding-standards.md`)
- Resume must not re-grant a **supervisor step-up** — elevated authorisation is deliberately not persistent (story 003)

## Dependencies

### Requires
- 001-operator-login

### Enables
- 007 active-batch resume, 009 session resume, 012 operator chip

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Restart with a step-up active | Session restores, **step-up does not** — elevation must be re-earned |
| Restart with an unconfirmed reading in progress | Component is active again, the reading is not restored; weight is re-read from the scale |
| Idle timeout mid-pour | Grace period while the scale shows movement; never logging out mid-pour |
| Operator disabled while logged in | Session ends at the next privileged action |
| Clock change across a restart | Session validity uses a monotonic measure where possible |

## Out of Scope

- Multi-user concurrent sessions on one station
- Remote session termination
