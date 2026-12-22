---
id: 003-scanner-unavailable
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-scanner-unavailable

## User Story

**As a** dyehouse operator
**I want** a way to keep working when the scanner fails
**So that** a broken peripheral does not stop the whole station — or worse, lock me out of it

## Requirements

FR-33 · FR-34 · NFR-05 · NFR-12

## Acceptance Criteria

- [ ] **Given** the scanner fails, **When** it does, **Then** unavailability is reported on the status strip within 5 seconds
- [ ] **Given** an unavailable scanner, **When** a batch must be selected, **Then** **touch selection remains available** (FR-03 permits scan *or* touch)
- [ ] **Given** an unavailable scanner, **When** identity verification is required, **Then** the agreed fallback applies and **the fallback is audited** — a manual override of a verification step is a traceability event
- [ ] **Given** an unavailable scanner, **When** an operator must log in, **Then** **the agreed degradation policy applies** *(see the open item below)*
- [ ] **Given** recovery, **When** the scanner returns, **Then** scanning resumes without a restart

## UI/UX Impact

Scanner status on the strip, plus the touch fallbacks. View 1's batch rows must be touch-selectable regardless — in the prototype they are unwired markup with no click handler at all (Finding 2.1), so this behaviour is built from requirements, not copied.

## API Dependencies

`002-dummy-integrations` story 005 — the scanner fault switch.

## Test Expectations

- Fault the scanner; assert batch selection still completes by touch
- Assert every verification fallback writes an audit event
- Recovery without restart
- **A login test once the open item is resolved**
- Part of `STEP-30-failure-tests.md`

## Technical Notes

> **OPEN ITEM — must be answered before this story is built.**
>
> System Context §7 grades scanner failure as **soft** (fall back to touch). But D-05 makes login **badge-scan + PIN**. Taken together, a dead scanner **locks out every operator** and the station becomes unusable — a soft failure in one place and a total failure in another.
>
> Two coherent resolutions, documented in the unit brief:
> 1. **Manual credential entry fallback** — operator id typed, PIN still required. Keeps NFR-12 (no shared accounts) intact; costs a keypad UI and gloved typing.
> 2. **Scanner is login-critical** — accept that a dead scanner stops the station, and treat the scanner as a critical peripheral rather than a soft one. Cheaper to build, worse on the floor.
>
> Recommendation: **option 1.** A peripheral failure that halts production fails NFR-05, and the keypad is also needed for PIN entry regardless.
>
> This is a **decision for the human**, not for the implementer to pick quietly. It changes whether login is one story or two.

- Verification fallbacks are audited because bypassing a check is exactly what an auditor will ask about later

## Dependencies

### Requires
- 001-scan-intake, 002/005-seed-scenario-and-fault-injection
- **A human decision on the open item above**

### Enables
- 006 login degradation, 007 touch selection

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Scanner fails mid-session with an operator logged in | Session continues; only new scans are affected |
| Scanner fails during login | Governed by the open item |
| Scanner returns intermittently | Debounced; touch fallback stays available throughout |
| Scanner connected but misreading | Not detectable as unavailability; surfaces as classification rejections |

## Out of Scope

- Hardware diagnostics
- Choosing the degradation policy — that is the human decision above
