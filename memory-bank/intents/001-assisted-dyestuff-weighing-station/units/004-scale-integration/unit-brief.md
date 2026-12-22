---
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Scale Integration

## Purpose

Deliver live weight from the correct scale to the operator within **200 ms** at **≥10 Hz** (NFR-01, IR-10),
and own everything else the scales do: tare, calibration state, capability data and failure behaviour.

This unit absorbs assumption **P-A1** — whether weight can be read continuously or only as a stabilised
value (pin Q16). Nothing above this boundary knows the answer.

## Scope

### In Scope

- The scale adapter for both devices (3 kg precision, 32 kg floor)
- Weight streaming to the API and onward to the UI as SSE
- Stability signalling — whether a reading is settled
- Tare and re-tare commands (FR-11)
- Calibration state and the block on an out-of-calibration scale (FR-14)
- Capacity and resolution registry, supplied to the D-04 selection rule
- Scale-unavailable behaviour: hard stop for the affected component (FR-30)
- Per-scale device health for the status strip

### Out of Scope

- The scale-selection **rule** — `001-weighing-kernel` (this unit supplies the capability data)
- Tolerance evaluation — `001-weighing-kernel`
- What to do with a confirmed reading — `009-weighing-session`
- Tare *values* per container — `008-recipe-and-materials` resolves those; this unit executes the command

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-11 | Re-tare | Must |
| FR-14 | Block weighing on an out-of-calibration scale | Must |
| FR-15 | Display live weight from the selected scale | Must |
| FR-30 | Scale unavailable | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `Scale` | A physical device | id, class, capacity, resolution, status |
| `ScaleSession` | An open connection to a scale for one component | scale id, component, tare applied, opened-at |
| `WeightReading` | One sample | value (`Quantity`), stable, timestamp, scale id |
| `CalibrationRecord` | Calibration provenance | scale id, performed-at, due-at, result |
| `ScaleHealth` | Device state | ready / fault / calibration due, last reading age |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `listScales` | Capability registry | — | `Scale[]` |
| `openSession` | Begin streaming for a component | scale id, component | `ScaleSession` |
| `streamWeight` | Continuous readings | session | SSE of `WeightReading` |
| `tare` | Zero the scale with the container on it | session | acknowledgement |
| `calibrationState` | Whether the scale may be used | scale id | due / valid, with reason |
| `health` | Device state for the strip | scale id | `ScaleHealth` |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **5** |
| Must | 5 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-live-weight-stream** — the weight on screen to track what is physically on the scale as I pour — *Must* — ✅ GENERATED
- [ ] **002-tare-and-retare** — to zero the scale with the empty container on it, and re-zero if something goes wrong — *Must* — ✅ GENERATED
- [ ] **003-calibration-block** — weighing blocked on a scale whose calibration has lapsed — *Must* — ✅ GENERATED
- [ ] **004-scale-capability-registry** — the station to know what each connected scale can do and route me to the right one — *Must* — ✅ GENERATED
- [ ] **005-scale-unavailable** — the station to tell me plainly when the scale is not responding — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 001 weighing-kernel | Readings are `Quantity`, never `number` |
| 002 dummy-integrations | *Runtime* — the Dummy Scale API is the current source |

### Depended By

| Unit | Reason |
|------|--------|
| 001 weighing-kernel | *Data only* — capacity registry feeds the D-04 rule (no code dependency) |
| 009 weighing-session | The reading being confirmed |
| 012 station-ui | Live readout, bar, scale badge, status strip |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| Scale indicators ×2 | Weight source | **High** — make, model and protocol unknown (pin Q15); continuous-read capability unconfirmed (pin Q16, A-05) |

---

## Technical Context

### Suggested Technology

Fastify + SSE. **Not polling** — the 200 ms budget decomposes as 100 ms sampling at 10 Hz plus ~100 ms for
transport, processing and render, which leaves no room for a polling interval.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Scale device (dummy today) | Device adapter | HTTP + SSE today; serial/TCP likely later |
| Station UI | Stream | SSE |

### Data Storage

| Data | Type | Retention |
|------|------|-----------|
| Scale configuration and capability | SQLite — **WeighingMS-mastered** | Permanent, configurable without redeployment (NFR-14) |
| Calibration records | SQLite — **WeighingMS-mastered** | ≥ 5 years (DR-01) |
| Weight readings | **Not persisted** | Transient — only the confirmed value is recorded, by unit 009 |

---

## Constraints

- **NFR-01** — ≤200 ms from source reading to displayed value, at ≥10 Hz.
- **Never log the weight stream** (`coding-standards.md`). At ≥10 Hz it would bury every real record.
- **No manual-entry path.** If the scale is unavailable, the component cannot be weighed (FR-30). This is a
  hard stop by design — a typed weight is not a measurement.
- Scale configuration is **file-based and runtime-loaded** (NFR-14); no compiled constants.
- The adapter must not leak whether the source is continuous or stabilised-only (P-A1). Consumers receive a
  stream plus a stability flag either way.
- A scale fault stops only the affected component; a component assigned to the other scale may proceed.

---

## Success Criteria

### Functional

- [ ] Live weight for a dispensing component updates continuously and matches the dummy's ramp
- [ ] Tare and re-tare are acknowledged before the operator is told they succeeded
- [ ] An out-of-calibration scale blocks weighing with a stated reason (FR-14)
- [ ] Injected scale fault produces a hard stop with an explicit message, not a frozen readout (FR-30)
- [ ] Both scales report health independently on the status strip

### Non-Functional

- [ ] Measured display lag ≤200 ms at the 95th percentile, at ≥10 Hz
- [ ] No weight reading appears in any log

### Quality

- [ ] Adapter port has a second implementation proving the IR-07 swap
- [ ] Latency is **measured**, not asserted
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-004-1 | DDD | Model the device session and reading; **ADR on SSE vs polling vs WebSocket** |
| bolt-004-2 | DDD | Weight streaming path, end-to-end, with latency measurement |
| bolt-004-3 | DDD | Tare, re-tare, zero commands |
| bolt-004-4 | DDD | Calibration state, capability registry, health and failure behaviour |

---

## Notes

FR-14 (calibration) has **no reference behaviour in the prototype** — nothing in the file addresses it
(Finding 10.7). It must be specified from requirements, not inferred from the UI.

The prototype's per-component `max` values (1600, 520, 125, 32, 14) are **not** scale capacities — they are
progress-bar axis ranges chosen so the tolerance band is visible (Finding 10.5). Wiring them to this unit's
capacity registry would be a defect: Yellow RGB's ±0.5 g band would span 0.03% of a 3000 g axis and vanish.
Capacity belongs here; axis range belongs to `012-station-ui`.
