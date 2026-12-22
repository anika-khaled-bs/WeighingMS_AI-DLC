---
id: 005-apply-tare
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-apply-tare

## User Story

**As a** dyehouse operator
**I want** the container's weight taken off before I start pouring
**So that** the number I am weighing against is the dyestuff alone

## Requirements

FR-10 · FR-11 · NFR-16 · NFR-13

## Acceptance Criteria

- [ ] **Given** an identified container, **When** weighing begins, **Then** its tare is applied and the readout shows **net** weight
- [ ] **Given** a tare, **When** applied, **Then** both the **master** tare and the **measured** tare are recorded
- [ ] **Given** a measured tare differing materially from the master, **When** detected, **Then** the operator is warned before pouring
- [ ] **Given** an applied tare, **When** the record is confirmed, **Then** the tare used is part of the immutable record
- [ ] **Given** tare arithmetic, **When** performed, **Then** it is exact decimal — a 1.850 kg tare must not introduce drift into a 24.000 kg target

## UI/UX Impact

Determines whether the big readout means net or gross. **This is a genuine brief/prototype conflict**: the brief specifies container tare, while the prototype's readout logic never subtracts the `tare` field it carries. The brief governs (recorded at Checkpoint 2), so the prototype's arithmetic is not copied here.

## API Dependencies

`004-scale-integration` story 002 (tare command), container masters from `003`.

## Test Expectations

- Tare applied; readout confirmed as net
- Both tares asserted on the confirmed record
- A discrepancy-warning test
- **A decimal test**: 25.850 kg gross minus 1.850 kg tare equals exactly 24.000 kg
- A re-tare interaction test with 004/002

## Technical Notes

- Recording master **and** measured tare is what makes a later discrepancy diagnosable — one value alone cannot distinguish a wrong container from a drifting scale
- The prototype ignores tare in its readout; the brief requires it. Flagged at Checkpoint 2 and resolved in the brief's favour, so this story's behaviour is **not** derived from the prototype's JavaScript
- The warning threshold is configuration, since the acceptable variance depends on the container type and FCI has not specified it

## Dependencies

### Requires
- 004-identify-container, 004/002-tare-and-retare

### Enables
- 009 weighing and confirmation

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Container already has material in it | Measured tare exceeds master; warned, since taring would hide existing contents |
| Tare applied twice | Idempotent — net does not double-subtract |
| Re-tare mid-pour | Per 004/002; audited, and the recorded tare is updated |
| Tare greater than scale capacity | Component cannot be weighed on that scale; selection re-evaluated |

## Out of Scope

- The tare command itself — unit 004
- Container identification — story 004
