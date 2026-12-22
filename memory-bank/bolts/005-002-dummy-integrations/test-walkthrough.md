---
stage: test
bolt: 005-002-dummy-integrations
created: 2026-12-22T13:40:00Z
---

## Test Report: Dummy Scale

### Result

| Gate | Result |
|------|--------|
| Tests | **42 passed / 42** (22 new) |
| Typecheck | clean |
| Lint | clean |
| Live SSE | **19.5 Hz sustained** over 2 s |

### Coverage

| Area | Notable |
|------|---------|
| Sampling rate | `SAMPLE_HZ ≥ 10`; strictly monotonic timestamps **even within one millisecond** — two ticks colliding would make a consumer ordering by timestamp drop one |
| Pour ramp | All three modes; landing asserted for **every seed component**, including `24.000 kg → 24.048`; deceleration asserted by comparing an early step against a late one; monotonic rise |
| Stability | Unstable while moving, stable once settled |
| Tare | Net zeroed; net/gross/tare separately retrievable; the 1.850 kg floor-scale case |
| Wire format | Decimal strings at unit precision; `24.000` keeps trailing zeros; negative net representable |
| Faults | Disconnection, out-of-calibration and over-range asserted as **distinct** states; not over-range exactly at capacity |

### Defect found

The pour targeted gross rather than net — see the implementation walkthrough. Caught
by the floor-scale tare case; the three dye components' 214 g tare was small enough
that their tests passed either way.

### Gaps

- End-to-end latency against NFR-01 is **not** measured here. This bolt proves the
  device can emit at rate; the 200 ms budget is measured through the station in bolt
  `013-004-scale-integration`, where the transport and render halves are added
- Fault injection over HTTP belongs to bolt `007`
