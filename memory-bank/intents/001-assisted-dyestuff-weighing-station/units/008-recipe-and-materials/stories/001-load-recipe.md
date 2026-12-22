---
id: 001-load-recipe
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-load-recipe

## User Story

**As a** dyehouse operator
**I want** the component list for my batch loaded in the order I must weigh it
**So that** I can see the whole job and know what comes next

## Requirements

FR-05 · FR-13 · **NFR-02** · NFR-16 · DR-03

## Acceptance Criteria

- [ ] **Given** a selected batch, **When** the recipe loads, **Then** every component appears with name, code, colour, target, tolerance, unit and sequence
- [ ] **Given** a loaded recipe, **When** inspected, **Then** quantities retain **exact decimal precision** — `24.000 kg` keeps three decimals
- [ ] **Given** a recipe, **When** ordered, **Then** components appear in the **MES-defined sequence**, not alphabetically or by size
- [ ] **Given** a loaded recipe, **When** the station is offline, **Then** it is available from cache with its age known
- [ ] **Given** a batch is selected online, **When** the recipe loads, **Then** it is **displayed within 3 seconds** (NFR-02)
- [ ] **Given** an invalid recipe, **When** loaded, **Then** it is refused with the specific defect named

## UI/UX Impact

Populates the component rail in view 2 and the summary rows in view 3. Colour swatches come from master data (Rule 5), so the rail's appearance is MES-driven.

## API Dependencies

`003-orgatex-integration` story 002. Exposes `ComponentRailView` to the UI.

## Test Expectations

- Load B-24187; assert all five components with exact targets and tolerances
- A precision test per component
- A sequence test asserting MES order is preserved
- **A measured NFR-02 test**: selection to recipe displayed, asserted ≤3 s online
- An offline load test from cache
- Invalid-recipe tests: no components, missing tolerance, duplicate sequence

## Technical Notes

- **Tolerance representation is settled by ADR in this unit** (ABSOLUTE / PERCENT / BANDED). The seed data is absolute and is **not** a consistent percentage of target — `6.0/1240.0` is 0.48% while `0.5/94.0` is 0.53% — so modelling it as a percentage would corrupt the targets
- Sequence is authoritative: dyestuffs before auxiliaries is a process requirement, not a display preference
- Quantities parse from strings directly into `Quantity`

## Dependencies

### Requires
- 003/002-read-recipe-and-masters, 007/003 or 007/004 selection

### Enables
- All other stories in this unit; 009 progression; 012 rail

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Recipe changes while the batch is active | Refused; in-flight changes are not applied |
| Component with a zero target | Refused as a data error |
| Component in an unknown unit | Refused, naming the unit |
| Two components of the same dyestuff | Permitted; treated as distinct line items |

## Out of Scope

- Identity verification — story 002
- Tare — story 005
