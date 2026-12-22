---
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Operator Identity

## Purpose

Establish who is at the station and what they are permitted to do: **badge scan + PIN** authentication
(D-05), local session management, and **supervisor step-up** for privileged actions — all of it working with
the network down (NFR-03).

## Scope

### In Scope

- Operator and supervisor model, roles and authority
- Credential storage: PINs **salted and hashed**, never recoverable
- Login and logout via badge + PIN
- Session persistence across power loss, supporting resume (NFR-06)
- **Supervisor step-up** on the operator's existing session — not a session swap
- Authority checks consumed by the override path (FR-23)

### Out of Scope

- Reading the badge — `005-scanner-integration`
- Applying an override to a reading — `009-weighing-session`
- Recording that an override happened — `010-audit-and-traceability`
- Any external identity provider. NFR-03 forbids a network dependency on login, at any price

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-28 | Authenticate the operator and authorise privileged actions | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `Operator` | A person who may weigh | operator id, badge id, name, shift, role, active |
| `Credential` | PIN verifier | operator id, salt, hash, algorithm, updated-at |
| `Session` | An authenticated presence at the station | session id, operator id, started-at, last-activity |
| `StepUp` | A supervisor authorisation granted within a session | session id, supervisor id, action, granted-at, expires-at |
| `Role` | Authority level | `OPERATOR` \| `SUPERVISOR` |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `login` | Authenticate badge + PIN | badge id, PIN | `Session` \| typed failure |
| `logout` | End the session | session id | — |
| `resume` | Restore a session after restart | — | `Session` \| none |
| `requestStepUp` | Supervisor authorises one action | session id, badge id, PIN, action | `StepUp` \| refusal |
| `authorise` | May this session perform this action? | session id, action | permit / deny with reason |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **4** |
| Must | 3 |
| Should | 1 |
| Could | 0 |

### Stories

- [ ] **001-operator-login** — to identify myself at the station with my badge and PIN — *Must* — ✅ GENERATED
- [ ] **002-session-persistence** — my session to survive a station restart and to end when I am done — *Must* — ✅ GENERATED
- [ ] **003-supervisor-step-up** — privileged actions to require my own credentials at the moment they are used — *Must* — ✅ GENERATED
- [ ] **004-role-authorisation** — each action in the station checked against the acting person's role — *Should* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 005 scanner-integration | Badge capture |
| 010 audit-and-traceability | Every login, failure and step-up is audited |

### Depended By

| Unit | Reason |
|------|--------|
| 009 weighing-session | Authority for override; operator attribution on every record |
| 012 station-ui | Login screen, operator chip, step-up prompt |

### External Dependencies

None — deliberately. See constraints.

---

## Technical Context

### Suggested Technology

Local session store in SQLite. PIN hashing with a memory-hard KDF (argon2id or scrypt), parameters in
configuration. **No JWT, no cloud IdP, no OAuth** — a station that cannot authenticate during a network
outage cannot satisfy AC-09.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Scanner | Internal | Typed identifier from unit 005 |
| Station API | Internal | Session guard on privileged routes |

### Data Storage

| Data | Type | Retention |
|------|------|-----------|
| Operators | SQLite — **WeighingMS-mastered** | Permanent |
| Credentials | SQLite — salted hashes only | Permanent; rotatable |
| Sessions | SQLite | Until logout or expiry; survives restart |
| Step-ups | SQLite | Short-lived; audited permanently |

---

## Constraints

- **NFR-12** — privileged actions require authentication; credentials are never shared between roles. A
  badge alone is a bearer token and cannot satisfy this for override, which is precisely why D-05 pairs it
  with a PIN.
- **Credentials must never be logged** — no PIN, hash, salt or token in any log line, at any level
  (`coding-standards.md`). This is the single rule most likely to be broken by a well-meant debug statement.
- **NFR-03** — authentication works fully offline. No external call on the login path.
- Supervisor step-up **augments** the operator's session; the operator does not log out. Forced by NFR-12
  plus the physical reality of one shop-floor terminal.
- A step-up authorises **one action**, is time-boxed, and is always audited.
- Failed login attempts are rate-limited and audited, without logging the attempted PIN.

---

## Success Criteria

### Functional

- [ ] Operator logs in with badge + PIN and is attributed on every subsequent weighing record
- [ ] Wrong PIN is refused with a generic message and an audit entry
- [ ] Supervisor step-up grants exactly one override and then expires
- [ ] Session resumes at the in-progress component after a power cut (NFR-06)
- [ ] Login succeeds with OrgaTEX unreachable (AC-09)

### Non-Functional

- [ ] No credential material appears in any log, verified by a log-scanning test
- [ ] PIN verification uses a memory-hard KDF with configured parameters
- [ ] Login completes within 2 s on station hardware

### Quality

- [ ] Security review of the credential path specifically
- [ ] 100% coverage on the authorisation decision function
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-006-1 | DDD | Model operator, credential, session, role; **ADR on local-only authentication and KDF choice** |
| bolt-006-2 | DDD | Login, logout, session persistence and resume |
| bolt-006-3 | DDD | Supervisor step-up and the authorisation decision function |

---

## Notes

The prototype provides **nothing** here. The operator chip (`R. Karim · Shift A`, line 444) is static text
and there is no login anywhere in the file. This unit is built entirely from D-03 and D-05, which resolved
assumption A-09 (brief Q28/Q37).

**Blocked by the same open item as unit 005**: if scanner failure degrades to manual batch selection but
login requires a badge scan, a dead scanner locks every operator out. The resolution changes this unit's
login surface — whether a typed badge id is an accepted input. **Carried to Checkpoint 3.**
