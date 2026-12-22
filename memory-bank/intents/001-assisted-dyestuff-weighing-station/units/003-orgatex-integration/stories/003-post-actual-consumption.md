---
id: 003-post-actual-consumption
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-post-actual-consumption

## User Story

**As a** production planner
**I want** the actual dispensed quantities posted back to OrgaTEX when a batch completes
**So that** the MES holds real consumption instead of assumed consumption — which is the whole reason this station exists

## Requirements

FR-26 · C-02 · DR-01 · DR-02 · NFR-13

## Acceptance Criteria

- [ ] **Given** a completed batch, **When** the write-back runs, **Then** each component's actual quantity, lot and operator is posted to OrgaTEX
- [ ] **Given** a posting, **When** it is sent, **Then** it carries an **idempotency key** derived from the batch and component
- [ ] **Given** the same posting sent twice, **When** received, **Then** OrgaTEX holds exactly one record — a retry must never double-count consumption
- [ ] **Given** a successful post, **When** it returns, **Then** the local record is marked synced with the time and the MES's acknowledgement
- [ ] **Given** a posted quantity, **When** inspected at the MES, **Then** it is **exactly** the confirmed value — no rounding introduced by transport
- [ ] **Given** posting fails, **When** it does, **Then** the local record stays authoritative and is queued, never discarded

## UI/UX Impact

Surfaces as the write-back state in view 3 and the sync indicator on the status strip. The operator must be able to tell *recorded locally* from *accepted by the MES* — conflating them would hide an unsynced batch.

## API Dependencies

`002-dummy-integrations` story 001 — runtime. The dummy's stored postings are **Step 26 evidence**.

## Test Expectations

- A round-trip test asserting posted values match confirmed records exactly
- **A double-post test** — the single most important test here, since duplicate consumption corrupts MES stock
- A failure test proving the local record survives and queues
- A decimal test: `1241.5 g` arrives as `1241.5`, not `1241.4999…`

## Technical Notes

- **Posting consumption is the only write the station ever makes to OrgaTEX** (C-02). Everything else is read-only. Enforce it at the adapter, not by convention
- Idempotency key must be deterministic and stable across restarts, or a crash-retry becomes a duplicate
- Confirmed records are immutable (DR-02); a correction is a **new** record with its own posting, never an edit of a sent one

## Dependencies

### Requires
- 002/001-dummy-orgatex-api, 009 confirmed records

### Enables
- 004-offline-sync-queue, 007 batch completion

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| OrgaTEX rejects a posting as invalid | Not retried blindly — flagged for attention, since retrying invalid data loops forever |
| Crash between post and acknowledgement | On restart the idempotent retry is safe; this is exactly the case the key exists for |
| Partial batch posted when the link drops | Remaining components queue; the batch is not reported fully synced |
| OrgaTEX accepts but returns a malformed acknowledgement | Treated as unconfirmed and retried — safe, because the post is idempotent |
| Clock skew between station and MES | Station timestamps are authoritative for its own records |

## Out of Scope

- Retry scheduling — story 004
- Deciding when a batch is complete — unit 007
