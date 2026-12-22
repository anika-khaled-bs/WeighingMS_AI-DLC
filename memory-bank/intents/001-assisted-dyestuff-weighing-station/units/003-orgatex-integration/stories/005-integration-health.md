---
id: 005-integration-health
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-integration-health

## User Story

**As a** dyehouse operator
**I want** to see at a glance whether the station is talking to OrgaTEX and how fresh its data is
**So that** I can tell the difference between a working station and one quietly running on yesterday's recipes

## Requirements

FR-34 · FR-31 · DR-03 · NFR-03

## Acceptance Criteria

- [ ] **Given** OrgaTEX is reachable, **When** health is queried, **Then** it reports connected with the last successful contact time
- [ ] **Given** OrgaTEX becomes unreachable, **When** the state changes, **Then** health reports disconnected **within 5 seconds**
- [ ] **Given** cached data, **When** health is queried, **Then** the **age of the cache** is reported alongside the link state
- [ ] **Given** pending sync entries, **When** health is queried, **Then** the count is included
- [ ] **Given** the link recovers, **When** it does, **Then** the recovery is reported promptly and without a restart

## UI/UX Impact

One segment of the persistent status strip (FR-34), alongside scale, scanner and printer. Cache age must be shown honestly — "connected" and "serving three-day-old recipes" are different states and the strip must not conflate them.

## API Dependencies

`002-dummy-integrations` stories 001 and 005.

## Test Expectations

- A transition test: healthy → faulted → healthy, asserting detection within 5 s each way
- A cache-age test asserting the reported age is accurate
- A test that health checks do not hammer the MES — probing must be cheap

## Technical Notes

- Health is a **pull with cached result**, not a per-request probe; the UI polls the station, the station does not poll the MES on every render
- Detection latency of 5 s is a deliberate compromise: fast enough for the operator, slow enough not to generate traffic
- Cache age is the detail most likely to be dropped under time pressure, and is precisely what makes DR-03 visible rather than theoretical

## Dependencies

### Requires
- 001-read-batch-queue, 004-offline-sync-queue

### Enables
- `012` status strip

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Link flapping | Debounced; the strip must not strobe |
| MES reachable but returning errors | Reported as degraded, distinct from disconnected |
| Slow MES within timeout | Reported connected with latency noted |
| No contact since startup | Reported as never-connected, not as stale |

## Out of Scope

- Rendering the strip — unit 012
- Other devices' health — their own units
