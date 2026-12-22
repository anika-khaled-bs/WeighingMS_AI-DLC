---
stage: plan
bolt: 005-002-dummy-integrations
created: 2026-12-22T13:20:00Z
---

## Implementation Plan: Dummy Scale

### Objective

A simulated balance streaming a believable pour at ≥10 Hz, with stability reporting
and tare/zero commands, for two configured scales (3 kg precision, 32 kg floor).

### Deliverables

| Path | Purpose |
|------|---------|
| `src/scale/model.ts` | `SimulatedScale` — a pure state machine, no timers |
| `src/scale/routes.ts` | Step 16 endpoints plus the SSE stream the station consumes |

### Technical Approach

The model holds **no timers**: it advances by `tick(now)` and is driven by the route's
interval in production and directly by tests otherwise. Sleeping in tests to observe a
ramp would be slow and flaky.

Internal arithmetic runs in **integer minor units** (tenths of a gram, thousandths of
a kilogram). This matters even in a dummy — accumulating a pour in floating point
would make the dummy the source of the very drift NFR-16 exists to prevent, and the
station would be blamed for it.

Transport is **SSE**. One-directional, auto-reconnecting, no sub-protocol; commands go
over plain HTTP.

### Acceptance Criteria

- ≥10 Hz with strictly monotonic timestamps
- `ok` mode lands at `target + tol × 0.4`; `over` at `target + tol × 4.8`
- Stability flag distinguishes a moving value from a settled one
- Tare zeroes net; gross and tare remain separately retrievable
- Both scales report their own capacity and resolution
