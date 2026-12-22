---
id: 002-read-recipe-and-masters
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-read-recipe-and-masters

## User Story

**As a** dyehouse operator
**I want** the station to fetch the recipe and material master data for the batch I selected
**So that** the targets and tolerances I weigh against are the ones the MES issued, exactly as issued

## Requirements

FR-05 · IR-07 · DR-03 · **NFR-16**

## Acceptance Criteria

- [ ] **Given** a selected batch, **When** its recipe is fetched, **Then** the component list arrives with target, tolerance, unit and sequence for each component
- [ ] **Given** a recipe response, **When** parsed, **Then** `24.000 kg` retains its three decimals and `1240.0 g` its one — **no precision is lost in transit or storage**
- [ ] **Given** material masters, **When** fetched, **Then** dyestuff codes, names, colours and lot references are cached for identity verification
- [ ] **Given** a cached recipe, **When** the batch is reopened offline, **Then** it is available unchanged, flagged with its refresh time
- [ ] **Given** a tolerance, **When** read, **Then** it is stored as **data on the component**, not re-derived from a percentage of target

## UI/UX Impact

Supplies everything in view 2 that is not the live weight: component names and colours in the rail, the target cell, the tolerance band bounds and the component identity header.

## API Dependencies

`002-dummy-integrations` story 001 — runtime only.

## Test Expectations

- A fidelity test asserting all five seed components survive fetch → store → read with exact decimals
- A test that tolerance is stored verbatim and **not** recomputed as 0.5% of target — the seed values are not a consistent fraction
- An offline test: recipe readable with the dummy stopped

## Technical Notes

- Tolerance representation is an open modelling question (ABSOLUTE / PERCENT / BANDED) settled by an ADR in unit 008. This story stores what arrives; it does not interpret it
- The colour field is presentational but comes from the master data, so the rail's swatches are MES-driven, not hard-coded (Rule 5)
- Quantities cross the wire as strings; parse directly into `Quantity`, never via `parseFloat`

## Dependencies

### Requires
- 002/001-dummy-orgatex-api, 001-read-batch-queue

### Enables
- All of unit 008; the 012 component rail

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Recipe with zero components | Rejected as invalid — a batch with nothing to weigh is a data error |
| Component referencing an unknown dyestuff code | Explicit integrity error naming the code; not a blank row |
| Recipe changes between fetches | Rejected for an **active** batch; in-flight recipe changes must not be silently applied |
| Missing tolerance | Rejected; a target without tolerance is unweighable |
| Duplicate component sequence numbers | Explicit error — progression order would be ambiguous |

## Out of Scope

- Lot and container capture — unit 008
- Identity verification logic — unit 008
