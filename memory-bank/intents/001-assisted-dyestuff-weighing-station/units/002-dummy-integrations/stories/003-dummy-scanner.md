---
id: 003-dummy-scanner
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-dummy-scanner

## User Story

**As a** developer with no barcode scanner attached
**I want** a Dummy Scanner that emits scan events on demand
**So that** badge login, batch selection by scan, dyestuff verification and container identification are all exercisable without hardware

## Requirements

IR-07 · FR-03 · FR-07 · FR-09 · FR-28 · FR-33

## Acceptance Criteria

- [ ] **Given** the dummy is running, **When** a scan is triggered with a payload, **Then** a scan event carrying that payload reaches the subscriber
- [ ] **Given** a payload, **When** emitted, **Then** it is **raw** — the dummy does not classify it as badge, batch, dyestuff or container
- [ ] **Given** an arbitrary unrecognised string, **When** scanned, **Then** it is delivered unchanged, so the station's rejection path can be tested
- [ ] **Given** the scanner is faulted, **When** a scan is attempted, **Then** the failure is reported, exercising FR-33

## UI/UX Impact

Drives the scan prompt on view 1 and the verification prompts in view 2. Also gates **login**, which is the sharp edge: with badge-scan authentication (D-05), a dead scanner locks out every operator — the open item carried into Wave 2.

## API Dependencies

None.

## Test Expectations

- Delivery test: triggered payload arrives intact
- An unrecognised-payload test, since rejection handling is a real requirement
- A fault test proving unavailability is reportable

## Technical Notes

- Classification is deliberately the **station's** job (`005-scanner-integration`), not the dummy's. A dummy that classified would hide the fact that the real scanner only returns a string
- Payloads needed by the seed scenario: operator badges, batch `B-24187`, the five dyestuff codes, container ids `C-09`…`D-05`
- **Scan payloads containing credentials must never be logged** — a badge id is an authentication factor

## Dependencies

### Requires
- None

### Enables
- `005-scanner-integration`; transitively 006, 007, 008

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Empty payload | Delivered as empty; the station rejects it |
| Very long payload | Delivered; length limits are the station's policy |
| Rapid repeated scans | All delivered in order; de-duplication is the station's concern |
| No subscriber | Event dropped, no error, no unbounded queue |

## Out of Scope

- Deciding what a payload *means* — unit 005
- Symbology and check digits — not modelled
