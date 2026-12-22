---
id: 003-capture-lot
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-capture-lot

## User Story

**As a** quality manager
**I want** the specific lot of each dyestuff recorded against the batch
**So that** if a lot turns out to be defective, I can find every batch it went into

## Requirements

FR-08 · **NFR-13** · DR-01 · DR-02

## Acceptance Criteria

- [ ] **Given** a verified dyestuff, **When** its lot is captured, **Then** the lot identifier is recorded against the component
- [ ] **Given** a confirmed weighing, **When** stored, **Then** the lot is part of the **immutable** record (DR-02)
- [ ] **Given** a lot, **When** captured by scan, **Then** no typing is required; when captured manually, **the manual entry is audited**
- [ ] **Given** a batch, **When** its traceability set is assembled, **Then** every component's lot is present — **no component may be confirmed without one**
- [ ] **Given** a lot not matching the material's known lots, **When** captured, **Then** it is flagged for confirmation rather than silently accepted

## UI/UX Impact

The lot display in view 2's component identity header, and a lot line per component on the ticket and the view-3 summary.

## API Dependencies

`005-scanner-integration` for lot scans, `003-orgatex-integration` story 002 for known lots.

## Test Expectations

- Lot captured and present on the confirmed record
- **A test that confirmation is refused with no lot** — the requirement that makes traceability real
- An audit test on manual lot entry
- An unknown-lot flagging test
- A traceability test asserting all five seed lots (`2026-0341` … `2026-0155`) are recoverable

## Technical Notes

- **Lot capture is the traceability requirement.** Without it the station records that 94.0 g of *something called Yellow RGB* was used, which does not support a recall. With it, a defective lot is traceable to every affected batch
- Manual entry is audited because it is the weak point — a typed lot can be wrong in ways a scanned one cannot
- Lot is part of the immutable record; a correction is a new record (DR-02), never an edit

## Dependencies

### Requires
- 002-verify-dyestuff-identity

### Enables
- 009 confirmation, 010 traceability set, 011 ticket content

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Two lots of one material in one component | Supported or explicitly refused — recorded as an open question for FCI, not assumed |
| Lot label unreadable | Manual entry with audit |
| Expired lot | Flagged; expiry enforcement is not specified and is **not invented here** |
| Lot captured then the material changed | Verification must be redone; the lot does not carry over |

## Out of Scope

- Expiry rules — not specified in the brief
- Stock deduction (C-02)
