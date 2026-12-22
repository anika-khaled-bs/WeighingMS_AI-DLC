---
id: 001-live-weight-stream
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-live-weight-stream

## User Story

**As a** dyehouse operator
**I want** the weight on screen to track what is physically on the scale as I pour
**So that** I can control the pour by watching the display instead of guessing and re-checking

## Requirements

FR-15 · **NFR-01** · IR-10 · IR-07

## Acceptance Criteria

- [ ] **Given** a scale session is open, **When** weight changes, **Then** the station receives samples at **≥10 Hz**
- [ ] **Given** a sample is produced at the scale, **When** it reaches the operator's display, **Then** the lag is **≤200 ms at the 95th percentile**
- [ ] **Given** the stream, **When** the UI consumes it, **Then** it is **server-sent events, not polling** — the latency budget does not survive a poll interval
- [ ] **Given** a sample, **When** delivered, **Then** it carries the value as a decimal string, a timestamp and a stability flag
- [ ] **Given** no component is active, **When** the stream is read, **Then** it is idle and consumes no scale session

## UI/UX Impact

Drives the primary readout in view 2 — the largest element on screen, legible at 1.5 m (NFR-08). Perceived responsiveness of the entire product is this story. A 500 ms lag makes the station feel broken even if every number is correct.

## API Dependencies

`002-dummy-integrations` story 002 (Dummy Scale) — runtime. Exposes an **SSE endpoint** consumed by `012-station-ui`.

## Test Expectations

- **A measured latency test, not an assumed one**: timestamp at the dummy, timestamp at render, assert p95 ≤200 ms
- A sustained-rate test over 60 s asserting no sample starvation
- A reconnect test: stream drops, client reconnects, no duplicate or missing samples
- Evidence for Workbook Step 20

## Technical Notes

- Budget decomposes as ~100 ms sampling + ~100 ms transport and render. **Both halves must be measured** — it is easy to spend the whole budget in one and discover it only on the demo
- SSE over WebSocket: one-directional, auto-reconnecting, no sub-protocol. Commands go over plain HTTP. Settled by ADR in this unit
- **Never log the weight stream** (`coding-standards.md`): at 10 Hz it floods the log and buries the events that matter
- The stream carries values only — it makes no judgement about them

## Dependencies

### Requires
- 002/002-dummy-scale-api

### Enables
- 009 confirmation gating, 012 live readout and zone rendering

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Scale disconnects mid-stream | Stream reports unavailable; the **last value is not left on screen as if live** |
| Client disconnects | Session released; no leaked subscription |
| Samples arrive out of order | Dropped by timestamp; the display never moves backwards in time |
| Two UIs on one scale | Both served from one upstream session |
| Scale over-range | Over-range reported explicitly, not as a large number |

## Out of Scope

- Tolerance evaluation — unit 001
- Deciding confirmability — unit 009
