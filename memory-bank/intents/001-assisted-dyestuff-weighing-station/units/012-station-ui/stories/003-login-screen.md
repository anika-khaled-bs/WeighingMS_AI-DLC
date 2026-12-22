---
id: 003-login-screen
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-login-screen

## User Story

**As a** dyehouse operator
**I want** to log in at the station with gloves on
**So that** identifying myself takes a scan and a few taps, not a struggle with a small keyboard

## Requirements

FR-28 · **NFR-07** · NFR-12 · D-05

## Acceptance Criteria

- [ ] **Given** no session, **When** the station is shown, **Then** the login screen appears and no other view is reachable
- [ ] **Given** the login screen, **When** a badge is scanned, **Then** the PIN prompt appears
- [ ] **Given** the PIN keypad, **When** measured, **Then** every key is **at least 15 mm** (NFR-07)
- [ ] **Given** PIN entry, **When** typed, **Then** digits are **masked** and never echoed
- [ ] **Given** a failed login, **When** refused, **Then** the message is **generic** — it must not reveal which factor failed
- [ ] **Given** a successful login, **When** it completes, **Then** the station proceeds to view 1

## UI/UX Impact

**No login exists in the prototype** — designed entirely from requirements, in the prototype's visual language. A gloved operator cannot use a standard keyboard, so the keypad is the design constraint, not a styling preference.

## API Dependencies

`006-operator-identity` story 001.

## Test Expectations

- Full login flow: badge scan then PIN then view 1
- **A measured key-size test ≥15 mm**
- A masking test asserting the PIN is never rendered in clear text
- A generic-message test for both wrong PIN and unknown badge
- **A test that no view is reachable without a session**, exercised against the router directly

## Technical Notes

- **Security — the PIN must never leave the browser in clear text beyond the transport, must never be logged, and must never appear in a DOM attribute, React dev-tools state or an error message.** Low-entropy credentials are easy to shoulder-surf, so masking is a real control, not decoration.
- Generic refusal messaging is deliberate. Distinguishing "unknown badge" from "wrong PIN" hands an attacker a badge oracle.
- Route guarding must be enforced by the **server** on every request too; a client-only guard is a convenience (boundary B5).
- **Depends on the scanner open item** (005/003): if manual credential entry is the agreed fallback, this screen needs an operator-id entry path as well.

## Dependencies

### Requires
- 006/001-operator-login, 001-station-shell
- **The scanner-failure decision** (005/003)

### Enables
- Every authenticated view

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Badge scanned twice | Second ignored while the PIN prompt is open |
| PIN entry abandoned | Times out, clears, and **retains nothing in memory** |
| Scanner unavailable | Per the open item in 005/003 |
| Session expires mid-batch | Returns to login; **the batch is not lost** and resumes on re-login (NFR-06) |
| Browser autofill attempting the PIN field | Suppressed — autofill on a shared terminal is a credential leak |

## Out of Scope

- Operator enrolment
- PIN change or reset
