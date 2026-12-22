---
id: 004-role-authorisation
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: should
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-role-authorisation

## User Story

**As a** quality manager
**I want** each action in the station checked against the acting person's role
**So that** the set of things an operator can do is defined in one place and cannot drift as features are added

## Requirements

FR-28 · NFR-12 · NFR-13

## Acceptance Criteria

- [ ] **Given** an action and a session, **When** authorisation is evaluated, **Then** a single decision function returns permit or refuse with a reason
- [ ] **Given** a privileged action, **When** reached by any path — UI, API or function key — **Then** the same check applies
- [ ] **Given** a refusal, **When** returned, **Then** it names the required role rather than failing opaquely
- [ ] **Given** a new privileged action, **When** added without registering a rule, **Then** it **defaults to refused**, not permitted
- [ ] **Given** the role model, **When** read, **Then** operator and supervisor are distinct, and no action is reachable by an unauthenticated caller

## UI/UX Impact

Determines which controls are enabled and what refusal text appears. Disabled-looking controls that then fail, or enabled controls that silently do nothing, are both worse than an explicit refusal with a reason.

## API Dependencies

None external.

## Test Expectations

- A matrix test of every action × every role
- **A fail-closed test**: an action with no registered rule is refused
- A test that no privileged endpoint is reachable unauthenticated
- A test that function-key paths hit the same check as button paths

## Technical Notes

- **Security — fail closed by default.** Defaulting to permitted is how authorisation gaps ship. The default must be refusal, enforced by the type of the registry rather than by reviewer diligence.
- Centralising the decision is what keeps authorisation auditable; scattered checks cannot be reviewed as a set.
- FR-35 function keys are a second input path to the same actions, and are the likeliest route to an unguarded action if checks live in button handlers.

## Dependencies

### Requires
- 001-operator-login, 003-supervisor-step-up

### Enables
- Every privileged action across units 007, 008, 009, 011

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Session expires between check and execution | Re-checked at execution; the check is not cached across the boundary |
| Role changes mid-session | Takes effect at the next authorisation check |
| Action invoked directly against the API | Same check; the UI is not the enforcement point (boundary B5) |
| Unauthenticated request | Refused before any domain logic runs |

## Out of Scope

- Role administration UI
- Fine-grained per-field permissions
