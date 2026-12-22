---
id: 003-calibration-block
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 003-calibration-block

## User Story

**As a** quality manager
**I want** weighing blocked on a scale whose calibration has lapsed
**So that** no batch record claims an accuracy the instrument cannot support

## Requirements

FR-14 · NFR-13 · DR-01

## Acceptance Criteria

- [ ] **Given** a scale reporting valid calibration, **When** a component is started, **Then** weighing proceeds
- [ ] **Given** a scale out of calibration, **When** a component is started, **Then** weighing is **blocked** and the reason states it is a calibration problem
- [ ] **Given** a blocked scale, **When** the operator looks at the screen, **Then** the block is unmistakable — not a dismissible toast
- [ ] **Given** calibration lapses mid-session, **When** it does, **Then** the operator is informed and **further confirmations are blocked**, while already-confirmed records stand
- [ ] **Given** a confirmed record, **When** stored, **Then** it carries the **calibration state at the time of weighing**

## UI/UX Impact

**No reference behaviour exists in the prototype** — this was an honest gap flagged at Checkpoint 2. The block must be a hard, non-dismissible state in view 2, consistent with the station's other refusal messaging.

## API Dependencies

`002-dummy-integrations` story 005 — the calibration fault switch.

## Test Expectations

- Block-on-start with calibration faulted
- Mid-session lapse: confirmations blocked, prior records intact
- Assert the calibration state is persisted on the record
- Part of `STEP-30-failure-tests.md`

## Technical Notes

- Calibration state is reported **by the device**; the station does not compute or assume it. The Dummy Scale supplies it, exactly as a real balance would
- Recording calibration state per reading is what makes NFR-13 auditable after the fact — without it, a later-discovered calibration problem cannot be scoped to affected batches
- Blocking at **confirmation** rather than at display is deliberate: the operator should still see the weight, so they can tell a calibration block from a dead scale

## Dependencies

### Requires
- 001-live-weight-stream, 002/005-seed-scenario-and-fault-injection

### Enables
- 009 confirmation gating, 010 traceability set

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Only scale that fits the component is uncalibrated | Weighing blocked; no silent fallback to a less suitable scale |
| Calibration expires between confirmations | Prior records stand, further ones blocked |
| Device cannot report calibration state at all | Treated as **unknown and blocking** — fail closed, not open |
| Calibration restored | Weighing resumes without a restart |

## Out of Scope

- Performing calibration
- Calibration scheduling or reminders
