---
id: 006-weigh-readout
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 006-weigh-readout

## User Story

**As a** dyehouse operator
**I want** the live weight, target and still-to-weigh large and updating as I pour
**So that** I can control the pour by watching the display from where I stand

## Requirements

FR-15 · FR-16 · FR-17 · **NFR-01** · **NFR-08** · IR-10

## Acceptance Criteria

- [ ] **Given** an active component, **When** the scale streams, **Then** the live value updates from **SSE**, not polling
- [ ] **Given** a sample at the scale, **When** it appears on screen, **Then** end-to-end lag is **≤200 ms at p95** (NFR-01)
- [ ] **Given** the readout, **When** viewed from **1.5 m**, **Then** it is legible (NFR-08)
- [ ] **Given** the three cells, **When** rendered, **Then** live value, target and still-to-weigh are all present with correct units and precision
- [ ] **Given** the zone, **When** it changes, **Then** the readout's colour changes at the correct boundary — using the **server's** zone, never a locally computed one
- [ ] **Given** the scale becomes unavailable, **When** it does, **Then** the readout shows unavailable — **the last value is not left on screen**

## UI/UX Impact

The centrepiece of view 2 and of the product. Perceived quality lives here: a laggy or stale readout makes the station feel broken regardless of correctness underneath.

## API Dependencies

`004-scale-integration` story 001 (SSE), `009-weighing-session` stories 001–002 (`WeighView`).

## Test Expectations

- **A measured p95 latency test**, not an assumed one — timestamp at the dummy, timestamp at render
- Zone colour transitions asserted at the Step 22 boundaries: `93.4 / 93.5 / 94.0 / 94.5 / 94.6`
- **A stale-value test**: fault the scale, assert the readout clears
- An SSE reconnect test
- A legibility check at Step 28; evidence `STEP-20-weigh-screen.png`

## Technical Notes

- `EventSource` with automatic reconnect. **Polling cannot meet the 200 ms budget** — a 200 ms poll interval alone consumes it entirely
- Render must not become the bottleneck: at 10 Hz, re-rendering the whole view per sample will miss the budget. Only the readout subtree updates
- The zone arrives **in the projection**. Recomputing it client-side would duplicate the core safety rule in the least trustworthy place (boundary B5)
- **Never log the stream** — at 10 Hz it floods the console and hides real errors

## Dependencies

### Requires
- 004/001-live-weight-stream, 009/001-display-target, 009/002-display-still-to-weigh

### Enables
- 007-tolerance-band, 009-function-keys

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| SSE drops mid-pour | Reconnects automatically; **the readout shows disconnected meanwhile, not a frozen value** |
| Value oscillating near a zone boundary | Colour tracks the server's zone; no client-side hysteresis that would disagree with the gate |
| Tab backgrounded | Stream continues; on return the current value is shown, not a replayed backlog |
| Component switch mid-stream | Readout rebinds to the new component and its scale |
| `prefers-reduced-motion` | No animated transitions on the value; the number simply updates |

## Out of Scope

- Tolerance evaluation — unit 001
- Confirmation gating — unit 009
