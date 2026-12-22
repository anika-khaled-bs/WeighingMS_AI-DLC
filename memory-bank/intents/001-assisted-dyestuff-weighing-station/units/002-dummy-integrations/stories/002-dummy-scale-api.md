---
id: 002-dummy-scale-api
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-dummy-scale-api

## User Story

**As a** developer with no physical balance on the desk
**I want** a Dummy Scale that streams a believable weight while "pouring", and accepts tare and zero commands
**So that** the live readout, tolerance colouring and confirmation gating can be built and demonstrated against a moving number rather than a static one

## Requirements

IR-07 · IR-10 · NFR-01 · FR-15 · FR-11 (command surface)

## Acceptance Criteria

- [ ] **Given** a pour is started, **When** the stream is read, **Then** weight samples arrive at **≥10 Hz** with a monotonic timestamp
- [ ] **Given** a pour toward `94.0 g` with tolerance `±0.5`, **When** it is told to land inside tolerance, **Then** it settles at approximately `target + tol × 0.4` and holds steady
- [ ] **Given** the same pour, **When** it is told to overshoot, **Then** it settles around `target + tol × 4.8`, well clear of the band
- [ ] **Given** a settled value, **When** stability is queried, **Then** the stream reports a stable/unstable flag, so the station can decide what a reading means
- [ ] **Given** a tare command, **When** issued, **Then** the reported net weight returns to zero and the tare value is retrievable
- [ ] **Given** two configured scales (3 kg and 32 kg), **When** either is addressed, **Then** it reports its own capacity and resolution

## UI/UX Impact

Supplies the number in the big readout — the single most-watched element in the product (NFR-08: legible at 1.5 m). The ramp shape is what makes the UI feel like a scale rather than a form.

## API Dependencies

None — it is the source. Consumed by `004-scale-integration`.

## Test Expectations

- A sample-rate test asserting ≥10 Hz sustained
- A landing test for both pour modes against every seed component, asserting the final value's zone
- Monotonic timestamps, with no duplicate or out-of-order samples
- A tare test: net returns to zero, gross is unchanged

## Technical Notes

- Ramp modelled on the prototype's simulation (line 796): `step = max(target × 0.004, remaining × 0.055)` on a ~34 ms tick. Decelerating as it approaches, which is what a real pour looks like
- The prototype's ramp is a **harness**, not product behaviour — but as a *dummy device* it is exactly the right model, since that is what the dummy is for
- Emits decimal strings, not floats
- **Must never log the weight stream** (`coding-standards.md`) — at 10 Hz it would flood the log and bury real events

## Dependencies

### Requires
- None

### Enables
- All of `004-scale-integration`; transitively 009 and the 012 live readout

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Consumer disconnects mid-pour | Stream closes cleanly, no leaked timer |
| Tare issued mid-pour | Accepted; net rebases from that instant |
| Load beyond capacity | Reports an over-range condition rather than an impossible number |
| Two consumers on one scale | Both receive the same samples; neither starves the other |
| `prefers-reduced-motion` | Irrelevant here — this is a data source, not an animation |

## Out of Scope

- Deciding whether a reading is confirmable — unit 009
- Calibration state — fault injection, story 005
