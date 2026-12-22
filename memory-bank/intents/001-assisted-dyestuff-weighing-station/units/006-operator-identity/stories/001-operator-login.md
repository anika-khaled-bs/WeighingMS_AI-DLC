---
id: 001-operator-login
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-operator-login

## User Story

**As a** dyehouse operator
**I want** to identify myself at the station with my badge and PIN
**So that** every weighing I perform is attributable to me, and nobody else's work is recorded under my name

## Requirements

FR-28 · **NFR-12** · D-03 · D-05 · NFR-13

## Acceptance Criteria

- [ ] **Given** the station is idle, **When** an operator scans a valid badge and enters the correct PIN, **Then** a session opens and their name appears in the top bar
- [ ] **Given** a valid badge with a wrong PIN, **When** submitted, **Then** login is refused **without revealing which factor failed**
- [ ] **Given** an unknown badge, **When** scanned, **Then** login is refused with the same generic message — badge enumeration must not be possible
- [ ] **Given** repeated failures, **When** a threshold is reached, **Then** further attempts are rate-limited and the lockout is audited
- [ ] **Given** a successful login, **When** audited, **Then** the event records who and when — and **never the PIN, its hash, or any token**
- [ ] **Given** no network, **When** an operator logs in, **Then** **authentication succeeds locally** (NFR-03) — offline weighing is impossible without it

## UI/UX Impact

**No login exists anywhere in the prototype** (unit brief note 4). This screen is designed from requirements. It must work with gloves: 15 mm minimum targets (NFR-07), badge scan as the primary path, a large PIN keypad as the second factor.

## API Dependencies

`005-scanner-integration` stories 001–002 for badge scans. Local credential store only — **no external identity provider**, by NFR-03.

## Test Expectations

- Valid login, wrong PIN, unknown badge — asserting **identical refusal messaging** for the latter two
- A rate-limit test with the lockout audit event
- **A test asserting no credential material reaches any log** — grep the log output in the test
- An offline login test with every dummy stopped
- A KDF test confirming PINs are never stored recoverably

## Technical Notes

- **Security**: PINs are stored only as a salted hash using a deliberately slow KDF (argon2id or scrypt — fixed by ADR). A PIN has very low entropy, so the KDF cost parameter is the only thing standing between a stolen database and every operator's PIN. This must not be weakened for login latency.
- Generic refusal messaging is deliberate: distinguishing "unknown badge" from "wrong PIN" hands an attacker a badge oracle.
- A badge alone is a bearer token — anyone holding it is the operator. That is why D-05 requires a second factor, and why badge-only login cannot satisfy NFR-12.
- Local-only authentication is a **conscious trade**: it is what makes NFR-03 achievable, and it is recorded in an ADR rather than left implicit.

## Dependencies

### Requires
- 005/002-scan-classification
- **The scanner-failure open item** (005/003) — it determines whether a manual-entry path is also needed

### Enables
- 002-session-persistence, 003-supervisor-step-up, and every attributable action in the product

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Badge scanned twice | Second scan ignored while the PIN prompt is open |
| PIN entry abandoned | Prompt times out and clears; nothing is retained |
| Operator record disabled | Refused with the same generic message |
| Badge valid but no PIN set | Refused; login cannot fall back to badge-only |
| Scanner unavailable | Governed by the open item in 005/003 |
| Two operators in quick succession | Second login replaces the first; the handover is audited |

## Out of Scope

- Password or PIN self-service reset
- Enrolling operators — assumed provisioned
- Supervisor authorisation — story 003
