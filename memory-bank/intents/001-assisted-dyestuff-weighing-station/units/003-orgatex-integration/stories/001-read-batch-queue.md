---
id: 001-read-batch-queue
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-read-batch-queue

## User Story

**As a** dyehouse operator
**I want** the station to fetch the current batch queue from OrgaTEX
**So that** the work I see on screen is the work the MES has actually scheduled, not a local list someone maintains separately

## Requirements

FR-01 · IR-07 · DR-03 · C-01 · C-02

## Acceptance Criteria

- [ ] **Given** OrgaTEX is reachable, **When** the queue is fetched, **Then** batches are retrieved with id, order, machine, shade and status, and cached locally
- [ ] **Given** a fetched batch, **When** stored, **Then** it is marked **cached and non-authoritative** (DR-03) — distinguishable in the schema from WeighingMS-mastered data
- [ ] **Given** a cached queue, **When** a refresh succeeds, **Then** the cache is replaced and the refresh time recorded
- [ ] **Given** all access to OrgaTEX, **When** traced, **Then** it passes through **one adapter port** (IR-07) — no other module holds an OrgaTEX URL
- [ ] **Given** quantities in the response, **When** parsed, **Then** they are read as decimal strings and never pass through a float

## UI/UX Impact

Populates view 1's batch queue — the station's first screen. Each row's status drives whether it is selectable (D-06), so the status field is load-bearing, not decoration.

## API Dependencies

`002-dummy-integrations` story 001 (Dummy OrgaTEX) — **runtime only**. The adapter compiles against its own port, which is what makes the real-MES swap a configuration change.

## Test Expectations

- Contract test against the dummy's queue endpoint
- A test proving cached rows are flagged non-authoritative
- A decimal-fidelity test on any quantity in the payload
- An architectural test asserting no OrgaTEX client is imported outside this unit

## Technical Notes

- Cache is a **read-through convenience for offline operation (NFR-03)**, never a second source of truth (C-01). When the MES disagrees with the cache, the MES wins
- Record `last_refreshed_at` per cached collection; the UI needs to show staleness honestly rather than implying freshness
- The station **never modifies anything in OrgaTEX except posting consumption** (C-02)

## Dependencies

### Requires
- 002/001-dummy-orgatex-api

### Enables
- 007 batch queue display and selection

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| OrgaTEX unreachable | Serve the cache, flagged stale — story 004 |
| Empty queue | Valid; the UI shows an empty state, not an error |
| Batch disappears from a refresh | Removed from cache unless it is the active batch, which must be reported, not silently dropped |
| Unknown status value | Treated as not-selectable and logged; never coerced to `RELEASED` |
| Payload schema drift | Rejected with a typed parse error naming the field |

## Out of Scope

- Selection and eligibility rules — unit 007
- Recipe content — story 002
