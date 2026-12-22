---
id: 004-dummy-printer
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-dummy-printer

## User Story

**As a** developer with no label printer attached
**I want** a Dummy Printer that accepts a print payload and retains it for inspection
**So that** ticket content and layout can be verified exactly, and printer failure can be exercised, without paper

## Requirements

IR-07 · FR-27 · FR-32 · NFR-14

## Acceptance Criteria

- [ ] **Given** a print payload, **When** submitted, **Then** it is accepted and stored verbatim
- [ ] **Given** a stored payload, **When** retrieved, **Then** it is byte-identical to what was sent — making it usable as a golden file
- [ ] **Given** the printer is faulted, **When** a print is submitted, **Then** it fails in a way the station can distinguish from a malformed payload
- [ ] **Given** a reprint of the same ticket, **When** submitted, **Then** the payload is identical to the original

## UI/UX Impact

Backs the Print action on view 3 and the printer indicator on the status strip. Its captured output is what proves the ticket preview matches what would actually print.

## API Dependencies

None.

## Test Expectations

- Round-trip fidelity: submitted payload equals retrieved payload, byte for byte
- A fault test distinguishing *printer down* from *bad payload* — the station must respond differently to each
- Golden-file comparison for a complete B-24187 ticket

## Technical Notes

- Stores the payload as opaque bytes. It must not parse or pretty-print it, or layout bugs would be invisible
- Printer language is undecided (the real printer is unspecified). The dummy accepts anything, which is correct — choosing ZPL now would be inventing a requirement

## Dependencies

### Requires
- None

### Enables
- `011-ticketing-and-printing`

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Empty payload | Accepted and stored as empty; the station decides if that is a bug |
| Very large payload | Accepted up to a configured cap, then an explicit too-large error |
| Print while faulted, then recovery | Earlier failures stay failed; the station owns requeueing |
| Duplicate ticket ids | Both stored and distinguishable — reprint is legitimate and must be observable |

## Out of Scope

- Rendering or layout — unit 011
- Actual printing
