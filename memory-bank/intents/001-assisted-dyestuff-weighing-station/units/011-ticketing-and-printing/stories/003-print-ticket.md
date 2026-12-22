---
id: 003-print-ticket
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-print-ticket

## User Story

**As a** dyehouse operator
**I want** to print the ticket when the batch is done
**So that** the container leaves the station with its paperwork attached

## Requirements

FR-27 · IR-07 · NFR-14

## Acceptance Criteria

- [ ] **Given** a completed batch, **When** Print is pressed, **Then** the rendered payload is dispatched to the printer
- [ ] **Given** a dispatch, **When** it succeeds, **Then** the print job is recorded with its ticket reference and time
- [ ] **Given** printer access, **When** traced, **Then** it passes through one adapter port (IR-07)
- [ ] **Given** a printed ticket, **When** reprinted, **Then** the payload is **identical** to the original
- [ ] **Given** the payload, **When** inspected at the Dummy Printer, **Then** it matches the on-screen preview exactly

## UI/UX Impact

The Print action on view 3. **In the prototype this button has no listener at all** (unit brief note 3) — the behaviour is built from requirements. The preview must match what prints, or the operator cannot trust either.

## API Dependencies

`002-dummy-integrations` story 004 (Dummy Printer) — runtime.

## Test Expectations

- Print a completed B-24187; assert the dummy captured the payload
- **A preview-versus-print equality test** — the comparison most likely to be skipped and most likely to drift
- A reprint identity test
- A job-recording test
- Evidence: `STEP-27-ticket.png`, `STEP-27-printer-api.png`

## Technical Notes

- The adapter emits a **neutral payload**; the concrete printer language (ZPL, ESC/POS, raw text) is chosen when the printer is known. Picking one now would be inventing a requirement
- Reprint identity matters because a reprint accompanying a container must not differ from the original — two different tickets for one batch is a traceability defect
- Printing is **off the critical path** (story 004): this story is about the happy path only

## Dependencies

### Requires
- 002-configurable-layout, 002/004-dummy-printer

### Enables
- 004-printer-unavailable, 012 view 3 print action

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Print pressed twice | Two jobs recorded; both are legitimate reprints, distinguishable in the record |
| Print of an incomplete batch | Refused (story 001) |
| Printer accepts but produces nothing | Not detectable by the station; recorded as dispatched, which is all it can honestly claim |
| Print after the next batch has started | Permitted via the reprint queue |

## Out of Scope

- Printer failure handling — story 004
- Physical print quality
