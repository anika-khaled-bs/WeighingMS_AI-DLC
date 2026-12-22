---
id: 004-identify-container
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-identify-container

## User Story

**As a** dyehouse operator
**I want** the station to know which container I am weighing into
**So that** the right tare is applied and the container travels with the right batch

## Requirements

FR-09 · FR-10 · NFR-13

## Acceptance Criteria

- [ ] **Given** an active component, **When** a container is scanned, **Then** it is identified and its master tare retrieved
- [ ] **Given** an unknown container, **When** scanned, **Then** it is rejected, naming the scanned id
- [ ] **Given** a container already in use for another component, **When** scanned, **Then** the conflict is reported rather than silently reassigned
- [ ] **Given** an identified container, **When** the record is confirmed, **Then** the container id is part of it
- [ ] **Given** a container, **When** identified, **Then** the id is displayed, so the operator can check it matches the physical label

## UI/UX Impact

The container display in view 2's identity area (`C-09`, `D-03` in the seed data). It must be visible, not implicit — the operator's cross-check against the physical container is the real safeguard.

## API Dependencies

`005-scanner-integration` story 002, `003-orgatex-integration` story 002 for container masters.

## Test Expectations

- Scan each seed container, assert identification and master tare (`214 g` for dye containers, `1.850 kg` for D-03/D-05)
- Unknown container rejected
- Conflict test with a container in use elsewhere
- Container id asserted present on the confirmed record

## Technical Notes

- Container tare is **material**: 1.850 kg is 7.7% of a 24 kg target. Getting the container wrong is a real weighing error, not a bookkeeping detail
- Container identity also feeds scale selection, since gross load is target **plus tare** (story 001/004)
- Conflict detection matters once a batch spans several containers — silent reassignment would misattribute tare

## Dependencies

### Requires
- 001-load-recipe, 005/002-scan-classification

### Enables
- 005-apply-tare, 009 confirmation

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Container label damaged | Manual entry with audit |
| Container used for two components deliberately | Permitted where the recipe allows; otherwise refused with the reason |
| Container master tare absent | Refused — weighing without a known tare is refused, not guessed |
| Measured tare far from master | Warned; likely the wrong container, which is exactly what this catches |

## Out of Scope

- Container cleaning or lifecycle
- Applying the tare — story 005
