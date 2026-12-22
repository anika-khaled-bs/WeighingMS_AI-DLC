---
id: 004-printer-unavailable
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-printer-unavailable

## User Story

**As a** dyehouse operator
**I want** a failed printer to be an inconvenience rather than a stoppage
**So that** I can finish the batch and print the ticket when the printer is fixed

## Requirements

**FR-32** · FR-34 · NFR-05

## Acceptance Criteria

- [ ] **Given** the printer is down, **When** a batch completes, **Then** **the batch still completes and the OrgaTEX posting still happens** — printing is off the critical path
- [ ] **Given** a failed print, **When** it fails, **Then** the ticket is **queued for reprint** and the operator is told clearly
- [ ] **Given** a queued ticket, **When** the station restarts, **Then** the queue survives
- [ ] **Given** the printer recovers, **When** a reprint is requested, **Then** the queued ticket prints with an **identical** payload
- [ ] **Given** printer state, **When** it changes, **Then** the status strip reflects it within 5 seconds
- [ ] **Given** a printer failure, **When** it occurs, **Then** it is distinguishable from a malformed payload — different operator actions

## UI/UX Impact

Printer status on the strip (FR-34) and the reprint affordance on view 3. The operator must understand the batch is **done and recorded** despite the printer — otherwise they will assume the work was lost and reweigh it.

## API Dependencies

`002-dummy-integrations` story 005 — the printer fault switch.

## Test Expectations

- **Fault the printer, complete a batch, assert completion and posting both succeed** — the structural independence FR-32 requires
- A queue test with a restart
- A reprint-after-recovery test asserting an identical payload
- A status-strip transition test
- Part of `STEP-30-failure-tests.md`

## Technical Notes

- **The independence is structural, not conventional.** Completion does not await a print result at all, so a printer fault cannot block production even if the print path hangs. A try/catch around a synchronous print would not satisfy this
- Of the four device failures this is the mildest, because the output is recoverable — the record already exists and the ticket can be reprinted from it at any time
- Distinguishing *printer down* from *bad payload* matters: one needs a technician, the other a developer

## Dependencies

### Requires
- 003-print-ticket, 002/005-seed-scenario-and-fault-injection

### Enables
- `012` status strip, the FR-32 demonstration

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Printer fails mid-dispatch | Job marked failed and queued; no partial print is assumed successful |
| Several tickets queued | All retained in order; each individually reprintable |
| Printer replaced with a different model | Adapter configuration change; queued payloads may need re-rendering from the record, which is possible because the record is immutable |
| Queue grows large | Bounded with an alert; never silently dropped |

## Out of Scope

- Automatic retry scheduling — manual reprint is sufficient for this build
- Printer driver installation
