---
id: 003-export-traceability
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: should
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-export-traceability

## User Story

**As a** quality manager
**I want** to export a batch's traceability set
**So that** I can supply it to an auditor or a customer without reading it off the station's screen

## Requirements

FR-29 · NFR-13 · NFR-11

## Acceptance Criteria

- [ ] **Given** a batch, **When** export is requested, **Then** the traceability set is produced in a machine-readable format
- [ ] **Given** an export, **When** produced, **Then** quantities are **strings**, preserving exact decimals — a JSON float would destroy them
- [ ] **Given** an export, **When** produced, **Then** it contains **no credential material**
- [ ] **Given** an export, **When** requested, **Then** it requires authorisation and **the export itself is audited**
- [ ] **Given** the same batch exported twice, **When** compared, **Then** the exports are identical — immutable data yields a reproducible export

## UI/UX Impact

Not part of the three supplied views. Exposed as an API endpoint, deliberately: adding an export button to the operator terminal was never in the UI/UX and would be inventing scope.

## API Dependencies

`002-assemble-traceability-set`.

## Test Expectations

- A golden-file export for a completed B-24187
- A decimal test asserting `24.000` exports as the string `"24.000"`
- **A test asserting no credential material appears in the export**
- An authorisation test and an audit-of-export test
- A reproducibility test

## Technical Notes

- **Security — an export is a disclosure boundary.** It leaves the station and may be forwarded onward. It must carry operator identity (which an auditor needs) but never authentication material. Exporting it is itself an auditable event, because *who took a copy of the batch record* is a reasonable question.
- Quantities as strings for the same reason as everywhere else: JSON numbers are IEEE-754 doubles, and a decimal that survived storage would be destroyed at the last step.
- `should` priority — the traceability set (story 002) is the requirement; exporting it is how it becomes portable, and the station is usable without it.

## Dependencies

### Requires
- 002-assemble-traceability-set, 006/004-role-authorisation

### Enables
- `FINAL-EVIDENCE.md` traceability demonstration

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Export of an incomplete batch | Permitted and **marked incomplete** |
| Very large batch | Streamed rather than buffered whole |
| Export while the batch is being weighed | Snapshot at request time, consistent and marked as a snapshot |
| Unauthorised export request | Refused and audited |

## Out of Scope

- PDF or printed report formatting
- Scheduled or automatic export
