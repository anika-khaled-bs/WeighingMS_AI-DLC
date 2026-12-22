---
id: 002-tare-and-retare
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-tare-and-retare

## User Story

**As a** dyehouse operator
**I want** to zero the scale with the empty container on it, and re-zero if something goes wrong
**So that** the number I weigh against is the dyestuff alone and not the 1.850 kg bucket under it

## Requirements

FR-11 · FR-10 (consumes this) · FR-15

## Acceptance Criteria

- [ ] **Given** a container on the scale, **When** tare is commanded, **Then** net weight reads zero and the tare value is recorded
- [ ] **Given** a tared scale, **When** re-tare is commanded mid-component, **Then** the scale re-zeroes and the **event is audited** — re-taring mid-pour changes what was measured
- [ ] **Given** a tare, **When** applied, **Then** both gross and net are retrievable; the station records which is which
- [ ] **Given** a confirmed reading, **When** re-tare is attempted, **Then** it does not retroactively alter it — confirmed records are immutable (DR-02)
- [ ] **Given** tare is commanded, **When** it completes, **Then** confirmation returns before the operator is told it succeeded

## UI/UX Impact

The `Re-tare` button in view 2's action row, mapped to a function key (FR-35). In the prototype `Re-tare` and `Quit` are **bound to the same `reset()`** (Finding 3.2) — the prototype does not distinguish them, so this story defines re-tare and unit 009 defines quit.

## API Dependencies

`002-dummy-integrations` story 002 — the dummy's tare command surface.

## Test Expectations

- Tare with a container, assert net zero and the recorded tare
- Mid-pour re-tare, assert re-zero **and** the audit event
- A test that a confirmed record is unaffected by a later re-tare
- A failure test: tare command rejected by the device, operator informed

## Technical Notes

- Expected tare comes from the container master (unit 008); **measured** tare comes from the device. They can differ, and that difference is diagnostically useful — record both
- Re-tare mid-component is legitimate (spill, wrong container) but it discards pour progress, so it is an audited event, not a silent one
- Seed tares are material: `214 g` for the dye containers, `1.850 kg` for D-03/D-05

## Dependencies

### Requires
- 002/002-dummy-scale-api, 001-live-weight-stream

### Enables
- 008 tare application, 009 quit semantics, 012 action row

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Tare with an over-capacity load | Rejected with a clear reason |
| Tare while the scale is unstable | Deferred until stable, or rejected — never taring a moving value |
| Re-tare with material already in the container | Permitted but audited; the operator has chosen to rebase |
| Device loses its tare on reconnect | Detected and the operator is told to re-tare, rather than silently weighing gross |
| Measured tare far from the master value | Warned — likely the wrong container |

## Out of Scope

- Container identification — unit 008
- Tare master data — unit 008
