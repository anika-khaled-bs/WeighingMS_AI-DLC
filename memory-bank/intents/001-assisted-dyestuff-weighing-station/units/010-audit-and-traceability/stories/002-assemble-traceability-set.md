---
id: 002-assemble-traceability-set
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-assemble-traceability-set

## User Story

**As a** quality manager
**I want** the complete traceability set for a batch in one place
**So that** when a lot is recalled or a shade fails, I can answer what went in, who weighed it and on what instrument

## Requirements

**FR-29** · NFR-13 · DR-01

## Acceptance Criteria

- [ ] **Given** a completed batch, **When** its traceability set is assembled, **Then** it contains every component with dyestuff code, **lot**, container, target, tolerance, actual, verdict, tare, **scale id**, **calibration state**, operator and timestamp
- [ ] **Given** a batch with an override, **When** assembled, **Then** the override, its authoriser and its reason are included
- [ ] **Given** a batch, **When** assembled, **Then** the associated audit events are included — including quits and failed verifications
- [ ] **Given** an incomplete batch, **When** assembled, **Then** a partial set is returned, **marked incomplete** rather than refused
- [ ] **Given** the set, **When** read, **Then** every quantity is the exact recorded decimal

## UI/UX Impact

None directly. It is the artifact the station exists to produce — the UI is the means of producing it.

## API Dependencies

`009-weighing-session` (records), `001-append-audit-events` (events). Read-only over local data.

## Test Expectations

- Assemble a completed B-24187; assert all five components with all required fields
- **A recall test — the question the set exists to answer**: given lot `2026-0387`, find every batch it entered
- An override-inclusion test
- An incomplete-batch test asserting the partial set is marked
- A decimal fidelity test across the whole set

## Technical Notes

- The field set is not arbitrary: lot answers *what material*, scale id and calibration state answer *measured how reliably*, operator answers *by whom*. Dropping any one leaves a question unanswerable after the fact
- Including quits and failed verifications matters — they are the near-misses, and an audit of a problem batch asks about them first
- Assembly is a read-only projection, so it can never corrupt what it reports

## Dependencies

### Requires
- 001-append-audit-events, 009/004-record-confirmed-weighing

### Enables
- 003-export-traceability, 011 ticket content

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Batch weighed across two sessions or operators | All operators listed per component, not one per batch |
| Batch with a corrected record | Both original and correction present, with their relationship explicit |
| Batch weighed entirely offline | Complete set, with sync state marked |
| Component never weighed | Listed as outstanding, not omitted |

## Out of Scope

- Export format — story 003
- Cross-batch analytics
