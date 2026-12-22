---
id: 005-component-progression
unit: 009-weighing-session
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-component-progression

## User Story

**As a** dyehouse operator
**I want** the station to move me to the next component automatically once one is confirmed
**So that** I work through the batch without choosing what comes next or losing my place

## Requirements

FR-24 · FR-06 · NFR-06

## Acceptance Criteria

- [ ] **Given** a confirmed component, **When** recording completes, **Then** the **next pending component in recipe sequence** becomes active
- [ ] **Given** the last component is confirmed, **When** recording completes, **Then** the batch completes and view 3 is shown
- [ ] **Given** a component already `done`, **When** selection is attempted, **Then** it is **refused** — done is terminal
- [ ] **Given** a newly active component, **When** it becomes active, **Then** the scale is re-selected for it and per-component state is **reset** — no carry-over of verification, lot, container or tare
- [ ] **Given** an interrupted session, **When** resumed, **Then** the active component is restored with prior confirmations intact (NFR-06)

## UI/UX Impact

The component rail's state transitions in view 2 (FR-06). The automatic advance plus scale switch is the heart of the **Step 23 five-component demo**, recorded continuously as evidence.

## API Dependencies

`008-recipe-and-materials` story 001 (sequence), `004-scale-integration` story 004 (re-routing).

## Test Expectations

- Confirm each of the five seed components in turn; assert each advance and the final transition to view 3
- **A scale-switch assertion** at Yellow RGB → Sodium Sulphate (3 kg → 32 kg)
- A test that per-component state resets on advance
- A reopen-done test asserting refusal
- A resume test mid-batch
- This sequence is `STEP-23-five-component-demo.mp4`

## Technical Notes

- Progression mirrors the prototype's logic (lines 814–822): mark `done`, find the first `pending`, select it, and show the done view when none remains. Behaviour, therefore authoritative
- **Resetting per-component state is where bugs hide.** A carried-over verification would let the next component be weighed without its own identity check — defeating FR-07. The prototype calls `reset()` on every `select()` (line 722), and that discipline is kept
- Sequence is the recipe's, not the array's incidental order

## Dependencies

### Requires
- 004-record-confirmed-weighing, 008/001-load-recipe

### Enables
- 007/006-complete-batch, 012 rail

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Component quit rather than confirmed | Stays pending; progression does not skip it (story 006) |
| Only component is confirmed | Batch completes immediately |
| Next component needs an unavailable scale | Progression occurs, weighing is blocked with the reason given |
| Restart between confirm and advance | Resolves deterministically on resume; **never skips a component** |
| All components done but the batch is not complete | Impossible by construction; asserted by test |

## Out of Scope

- Completion summary — unit 007
- Manual reordering — not a requirement
