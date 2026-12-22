---
id: 003-confirm-within-tolerance
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-confirm-within-tolerance

## User Story

**As a** dyehouse operator
**I want** to confirm a component only when the weight is actually acceptable
**So that** I cannot record an out-of-tolerance quantity by pressing a button at the wrong moment

## Requirements

**FR-20** · FR-18 · BR-P3 · NFR-13

## Acceptance Criteria

- [ ] **Given** the live weight is in the `ok` zone, **When** the operator confirms, **Then** the reading is accepted
- [ ] **Given** the weight is `over`, `near` or `under`, **When** confirmation is attempted, **Then** it is **refused**, naming the zone
- [ ] **Given** the `near` zone, **When** evaluated, **Then** it does **not** enable confirmation — it is a colour cue only (Finding 4.2)
- [ ] **Given** confirmation, **When** evaluated, **Then** the decision is made **server-side**; the UI's disabled button is a convenience, **not the control**
- [ ] **Given** a confirmation request sent directly to the API while out of tolerance, **When** received, **Then** it is refused — the enforcement point is the server (boundary B5)
- [ ] **Given** an unstable or unavailable scale, **When** confirmation is attempted, **Then** it is refused, naming the device

## UI/UX Impact

The Confirm button's enabled state and the status line in view 2. The prototype gates with `$("btn-ok").disabled = (z !== "ok")` (line 779) — correct behaviour, but **client-side only**. Here the server decides, and the button merely reflects it.

## API Dependencies

`001-weighing-kernel` story 003 (zones), `004-scale-integration` stories 001/003/005 (value, calibration, availability).

## Test Expectations

- **The Step 22 boundary set as the contract**: `93.4 / 93.5 / 94.0 / 94.5 / 94.6` → refuse / accept / accept / accept / refuse
- **An API-level test bypassing the UI entirely** with an out-of-tolerance value, asserting refusal. This is the test that proves B5 is real
- A `near`-zone test asserting refusal despite the colour cue
- Refusal tests for unstable scale, uncalibrated scale and unavailable scale
- Refusal tests for missing verification, lot or container

## Technical Notes

- **This is the product's core safety rule.** Everything else supports it. A client-side-only gate is bypassable by anyone with the network tab open, which is why the server is the enforcement point
- Confirmation preconditions are a conjunction: zone `ok` **and** identity verified **and** lot captured **and** container identified **and** scale calibrated, available and stable. Each has its own refusal reason, or the operator cannot tell what to fix
- The `near` zone has no business-rule source and must never acquire gating power by accident — hence an explicit test

## Dependencies

### Requires
- 001/003-tolerance-zone-evaluation, 008/002, 008/003, 008/004, 008/005, 004/003, 004/005

### Enables
- 004-record-confirmed-weighing, 005-component-progression

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Weight leaves tolerance between press and processing | **Re-evaluated at the server at processing time**; refused if it has left |
| Weight exactly at `target + tol` | Accepted — the boundary is inclusive |
| Double-press of Confirm | One record; the second is rejected as already-confirmed |
| Confirm while the scale is settling | Refused until stable |
| Confirm with no active component | Refused |

## Out of Scope

- Writing the record — story 004
- Override — story 008
