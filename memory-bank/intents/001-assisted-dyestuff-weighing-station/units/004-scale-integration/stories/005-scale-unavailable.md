---
id: 005-scale-unavailable
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-scale-unavailable

## User Story

**As a** dyehouse operator
**I want** the station to tell me plainly when the scale is not responding
**So that** I never mistake a frozen number for a real one and confirm a weight that was never measured

## Requirements

FR-30 · FR-34 · NFR-05

## Acceptance Criteria

- [ ] **Given** the scale becomes unreachable, **When** it does, **Then** the station detects it **within 5 seconds** and reports it on the status strip
- [ ] **Given** the scale is unavailable, **When** the operator views the readout, **Then** the value is shown as **unavailable — the last known value is not left displayed as if live**
- [ ] **Given** the scale is unavailable, **When** confirmation is attempted, **Then** it is refused with the scale as the stated reason
- [ ] **Given** an unavailable scale, **When** it recovers, **Then** streaming resumes and the strip returns to healthy **without a restart**
- [ ] **Given** a session interrupted by scale loss, **When** the scale returns, **Then** the session is resumable with prior confirmed components intact (NFR-06)

## UI/UX Impact

**The most dangerous failure mode in the product.** A stale number on a large, confident readout is worse than no number — the operator trusts it. The display must make unavailability unmistakable at a glance. No prototype reference behaviour exists for this.

## API Dependencies

`002-dummy-integrations` story 005 — the scale fault switch.

## Test Expectations

- Fault the scale mid-pour; assert detection ≤5 s, the readout clears, confirmation is refused
- **A specific test that the stale value is not retained on screen**
- Recovery without restart
- Resume with prior components intact
- Part of `STEP-30-failure-tests.md`

## Technical Notes

- Detection via sample-arrival timeout, not a separate heartbeat — if samples stop at 10 Hz, the scale is gone, and this needs no extra traffic
- Failing closed is the rule: when the station cannot measure, it must not permit a record claiming it did
- Distinguish *disconnected* from *out of calibration* (story 003) from *over-range*. Three different operator actions; one generic error would send them to the wrong one

## Dependencies

### Requires
- 001-live-weight-stream, 002/005-seed-scenario-and-fault-injection

### Enables
- `012` status strip and readout states

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Scale drops exactly as confirm is pressed | Confirmation refused; **no record written** from an unverified reading |
| Intermittent connection | Debounced, but any confirmation during an unstable window is refused |
| Scale returns reporting a different tare | Operator told to re-tare |
| Scale returns mid-pour with material in the container | Current reading shown; pour progress is not assumed to have continued |

## Out of Scope

- Calibration blocking — story 003
- Rendering the strip — unit 012
