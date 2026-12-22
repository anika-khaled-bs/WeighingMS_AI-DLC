---
id: 006-complete-batch
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 006-complete-batch

## User Story

**As a** dyehouse operator
**I want** the station to close the batch once every component is weighed and show me the summary
**So that** I know the job is finished and the figures have gone where they need to go

## Requirements

FR-25 · FR-26 · FR-27 · DR-02 · NFR-13

## Acceptance Criteria

- [ ] **Given** all components are confirmed, **When** the last one is confirmed, **Then** the batch transitions to complete and view 3 is shown
- [ ] **Given** a completed batch, **When** the summary is built, **Then** it lists every component with target, actual and verdict, plus the **total dispensed**
- [ ] **Given** completion, **When** it occurs, **Then** the OrgaTEX write-back is triggered (FR-26)
- [ ] **Given** completion with the printer down, **When** it occurs, **Then** the batch **still completes and still posts** — printing is off the critical path (FR-32)
- [ ] **Given** a completed batch, **When** anything attempts to modify it, **Then** it is refused — complete is terminal (DR-02)
- [ ] **Given** an incomplete batch, **When** completion is attempted, **Then** it is refused, naming the outstanding components

## UI/UX Impact

View 3 — the completion summary. The prototype's done view shows a total of `35.322 kg` and `ALL WITHIN TOLERANCE`; those figures are **computed here**, never hard-coded. They happen to be arithmetically correct for the seed data, which makes them a convenient check and a tempting shortcut.

## API Dependencies

`003-orgatex-integration` story 003 (posting), `009-weighing-session` (confirmed records), `011-ticketing-and-printing` (ticket).

## Test Expectations

- Complete B-24187 end to end; assert the summary totals `35.3221 kg` from **computed** component actuals
- Assert the verdict line is derived, not asserted
- **A printer-down test asserting completion and posting still succeed**
- An immutability test on a completed batch
- An incomplete-completion test naming outstanding components

## Technical Notes

- The total is the sum of confirmed actuals via the kernel's decimal arithmetic. `1241.5 + 385.4 + 94.2 g + 23.980 + 9.621 kg = 35.3221 kg` — matching the prototype exactly, which is a useful signal that both the arithmetic and the seed data are consistent
- Printing independence is **structural, not conventional**: completion does not await a print result, so a printer fault cannot block production
- `ALL WITHIN TOLERANCE` is only true when it is true. Deriving it means an overridden component shows differently

## Dependencies

### Requires
- 009 all components confirmed, 003/003-post-actual-consumption

### Enables
- 011 ticket generation, 012 view 3

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Completion while OrgaTEX is down | Completes locally, posting queues (FR-31), and **the summary says so** |
| A component confirmed via override | Summary reports it as overridden, not as within tolerance |
| Crash during completion | Resolves to completed or not-completed on restart — never half |
| Next batch started before printing | Permitted; the reprint queue retains the ticket |

## Out of Scope

- Ticket rendering — unit 011
- Posting mechanics — unit 003
