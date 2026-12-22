---
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: simple-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Dummy Integrations

## Purpose

Stand in for the four external systems that are unavailable in this lab — OrgaTEX, the scales, the scanner
and the printer — as **running services reached over HTTP**, so that no scenario data is ever embedded in a
UI component (**Lab Rule 5**) and the product is demonstrable end-to-end (**Rule 6**).

These are product components, not test fixtures.

## Scope

### In Scope

- **Dummy OrgaTEX API** — batch queue, batch detail, recipe, consumption posting
- **Dummy Scale API** — scale list, status, weight stream, tare
- **Dummy Scanner** — emits classified scan events
- **Dummy Printer** — accepts and captures ticket payloads
- The **seed scenario**: batch B-24187 · order SO-9931 · machine JET-04 · shade Teal 4C · five components
- **Scenario control** for demos: normal dispense, overshoot, device fault, OrgaTEX offline
- Health endpoints for every simulated device

### Out of Scope

- Any adapter or consuming logic — that lives in units 003, 004, 005, 011
- Business rules. A dummy serves data; it never decides whether a reading is in tolerance
- Persistence beyond process lifetime, except where a scenario requires it

---

## Assigned Requirements

**None.** This is the only unit with no assigned FR.

Its justification is **Lab Rule 5**, **Workbook Steps 16–18**, and the *training substitutes* section of
`requirements.md`. Flagged as a genuine gap in requirement coverage rather than papered over — see the open
items in `units.md`.

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `SeedBatch` | A batch in the simulated queue | batch id, order, machine, fabric/lot, shade, component count, status |
| `SeedComponent` | A recipe line | code, name, colour, target, unit, tolerance, scale class, display max, lot, container, tare |
| `SimulatedScale` | A scale instance | id, class, capacity, resolution, status, current value |
| `Scenario` | Demo control state | mode, landing point, injected faults |
| `CapturedTicket` | Printer output | payload, timestamp |

### Key Operations

| Operation | Endpoint | Outputs |
|-----------|----------|---------|
| List batches | `GET /api/batches` | Queue with statuses |
| Get batch | `GET /api/batches/:batchId` | Batch header |
| Get recipe | `GET /api/batches/:batchId/recipe` | Ordered components |
| Post consumption | `POST /api/batches/:batchId/consumption` | Acknowledgement, idempotent |
| List scales | `GET /api/scales` | Both scales with capability |
| Scale status | `GET /api/scales/:scaleId/status` | ready / fault / calibration due |
| Weight | `GET /api/scales/:scaleId/weight` | Current value + stability |
| Tare | `POST /api/scales/:scaleId/tare` | Acknowledgement |
| Print ticket | `POST /api/tickets` | Captured ticket id |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **5** |
| Must | 5 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-dummy-orgatex-api** — a standalone Dummy OrgaTEX service serving batches, recipes and material masters over HTTP — *Must* — ✅ GENERATED
- [ ] **002-dummy-scale-api** — a Dummy Scale that streams a believable weight while "pouring", and accepts tare and zero commands — *Must* — ✅ GENERATED
- [ ] **003-dummy-scanner** — a Dummy Scanner that emits scan events on demand — *Must* — ✅ GENERATED
- [ ] **004-dummy-printer** — a Dummy Printer that accepts a print payload and retains it for inspection — *Must* — ✅ GENERATED
- [ ] **005-seed-scenario-and-fault-injection** — one loadable scenario containing batch B-24187 and its five components, plus switches to fault each device — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

*None* — deliberately, including **no dependency on `001-weighing-kernel`**. The dummies serve quantities as
plain decimal strings so that a kernel bug cannot be masked by a dummy that shares its arithmetic.

### Depended By

| Unit | Reason |
|------|--------|
| 003 orgatex-integration | Target of the OrgaTEX adapter |
| 004 scale-integration | Weight stream and tare |
| 005 scanner-integration | Scan events |
| 011 ticketing-and-printing | Print target |

### External Dependencies

None. That is the point of this unit.

---

## Technical Context

### Suggested Technology

Fastify, separate from the station API so it is unambiguously a different process. SSE for the weight
stream. In-memory state with a reset endpoint.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Station adapters | API | HTTP (JSON) + SSE |

### Data Storage

In-memory, seeded at boot. Captured tickets retained for the session so FR-27 is inspectable.

---

## Constraints

- Quantities are served as **decimal strings**, never JSON numbers (boundary B6, NFR-16). A JSON number here
  would reintroduce IEEE-754 at the exact comparison the Step 22 cases test.
- The weight stream must sustain **≥10 Hz** so the ≤200 ms budget (NFR-01, IR-10) is genuinely exercised
  rather than asserted.
- The stream reproduces the prototype's pour ramp — fast at first, easing near target
  (`step = max(target × 0.004, remaining × 0.055)`, prototype line 796) — so the UI is driven realistically.
- Landing points must be configurable, with the prototype's two defaults available: in-band
  (`target + tol × 0.4`) and over (`target + tol × 4.8`).
- Seed data is taken from the prototype verbatim (lines 677–683) and from Workbook Step 17. Nothing is
  invented beyond it.
- Fault injection must cover every failure boundary in §7 of the System Context.

---

## Success Criteria

### Functional

- [ ] All nine Workbook Step 16–18 endpoints respond with the seeded scenario
- [ ] The five seed components are served with exact targets, units and tolerances
- [ ] Overshoot scenario drives a component past `target + tol`
- [ ] OrgaTEX-offline scenario causes the adapter to queue rather than fail
- [ ] Consumption posting is idempotent — the same post twice yields one record

### Non-Functional

- [ ] Weight stream sustains ≥10 Hz for the duration of a component
- [ ] No quantity is serialised as a JSON number anywhere in any response

### Quality

- [ ] Contract tests shared with the consuming adapters
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-002-1 | Simple | Dummy OrgaTEX API + seed scenario *(Workbook Step 16–17)* |
| bolt-002-2 | Simple | Dummy Scale API with the pour ramp and stability *(Step 18)* |
| bolt-002-3 | Simple | Dummy Scanner + Dummy Printer |
| bolt-002-4 | Simple | Scenario control and fault injection |

---

## Notes

The Dummy OrgaTEX API is worth more than a stand-in. No OrgaTEX interface document exists — the brief calls
this *"blocking"* (pin Q6) — so this unit **defines the interface we expect**. That definition is itself a
deliverable: it is the concrete question to put to the vendor, far more useful than another list of open
questions.

The Dummy Scanner has nothing to port. The prototype contains no scanner handler whatsoever (Finding 2.1),
so this is the first implementation of scanning in the product, not a substitute for existing behaviour.
