---
id: 008-completion-view
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 008-completion-view

## User Story

**As a** dyehouse operator
**I want** a summary of the finished batch with its ticket
**So that** I can check the whole job at a glance, print the paperwork and move to the next batch

## Requirements

FR-25 · FR-27 · FR-32 · FR-26

## Acceptance Criteria

- [ ] **Given** a completed batch, **When** view 3 renders, **Then** it lists every component with target, actual and verdict, plus the computed total
- [ ] **Given** the summary, **When** rendered, **Then** the total and verdict are **computed from API data** — the prototype's `35.322 kg` and `ALL WITHIN TOLERANCE` are **never hard-coded** (Rule 5)
- [ ] **Given** an overridden component, **When** rendered, **Then** it is shown as **overridden**, not as within tolerance
- [ ] **Given** the ticket preview, **When** rendered, **Then** it matches the payload that would print
- [ ] **Given** Print, **When** pressed, **Then** the ticket is dispatched; **when the printer is down, the batch still shows complete and posted**
- [ ] **Given** Next batch, **When** pressed, **Then** the station returns to view 1 with state cleared
- [ ] **Given** the OrgaTEX write-back, **When** it is pending, **Then** the view says so rather than implying it is done

## UI/UX Impact

View 3 in full. **Neither Print nor Next batch has a listener in the prototype** (unit brief note 3) — both are built from requirements. The summary layout and ticket card styling are reused.

## API Dependencies

`007-batch-management` story 006 (`CompletionView`), `011-ticketing-and-printing` stories 001–004.

## Test Expectations

- Complete B-24187; assert the total renders as **`35.322 kg` computed from the five actuals**, matching the prototype's figure arithmetically
- A test asserting the verdict line is derived — an overridden component changes it
- A preview-versus-print equality test
- **A printer-down test asserting the view still reports complete and posted**
- A next-batch test asserting state is cleared
- Playwright end-to-end; evidence `STEP-25-confirmation.png`, `STEP-27-ticket.png`

## Technical Notes

- The prototype's total is arithmetically correct for its seed data (`1241.5 + 385.4 + 94.2 g + 23.980 + 9.621 kg = 35.3221 kg`), which makes hard-coding it **tempting and undetectable by eye**. It must be computed, and the test asserts it against API data rather than the literal
- Distinguishing *recorded locally* from *accepted by OrgaTEX* is a correctness requirement, not a nicety — conflating them would hide an unsynced batch
- Next batch must clear session-scoped state fully, or the following batch inherits stale context

## Dependencies

### Requires
- 007/006-complete-batch, 011/001-assemble-ticket, 011/003-print-ticket, 011/004-printer-unavailable

### Enables
- The full end-to-end demonstration

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Completed while offline | Shown complete with **sync pending clearly stated** |
| Printer down | Complete and posted; ticket queued for reprint with that said plainly |
| Next batch pressed before printing | Permitted; the reprint queue retains the ticket |
| Batch with a quit-then-reweighed component | Summary shows the confirmed record only; the quit is in the audit trail |

## Out of Scope

- Ticket layout — unit 011
