---
id: 005-seed-scenario-and-fault-injection
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-seed-scenario-and-fault-injection

## User Story

**As a** demonstrator of the finished station
**I want** one loadable scenario containing batch B-24187 and its five components, plus switches to fault each device
**So that** the full happy path and every failure requirement can be shown on demand, reproducibly

## Requirements

FR-30 · FR-31 · FR-32 · FR-33 · NFR-06 · **Lab Rule 6** (demonstrable end-to-end)

## Acceptance Criteria

- [ ] **Given** a fresh start, **When** the scenario is loaded, **Then** batch **B-24187** exists with all five components at their documented targets, tolerances, units, lots, containers and tares
- [ ] **Given** the scenario, **When** inspected, **Then** it contains batches in **several statuses**, so the FR-02 refusal path has something to refuse
- [ ] **Given** a loaded scenario, **When** reloaded, **Then** state resets to the initial condition — demos are repeatable
- [ ] **Given** the scale fault switch, **When** enabled, **Then** the station observes scale unavailability (FR-30)
- [ ] **Given** the OrgaTEX fault switch, **When** enabled, **Then** the station observes MES unavailability and queues for later sync (FR-31)
- [ ] **Given** the printer fault switch, **When** enabled, **Then** printing fails while **the batch still completes and posts** (FR-32)
- [ ] **Given** the scanner fault switch, **When** enabled, **Then** the station observes scanner unavailability (FR-33)
- [ ] **Given** a calibration fault, **When** enabled, **Then** the scale reports out-of-calibration, exercising FR-14

## UI/UX Impact

The scenario is the content of every screen in the demo. The fault switches are what make the status strip (FR-34) show something other than all-green — without them its failure states are untestable.

## API Dependencies

Spans all four dummies: stories 001–004 in this unit.

## Test Expectations

- A fixture test asserting the exact seed values, so accidental edits are caught
- One test per fault switch, asserting the station-observable symptom
- A reload test proving idempotent reset
- The seed set exported as **`STEP-17-dummy-data.json`** evidence

## Technical Notes

- Seed values come from the prototype's component array (lines 677–683), which is **harness data** — reused as a *scenario*, never as *agreed requirements*. The distinction matters: it is a plausible demo, not FCI's confirmed recipe
- **Watch the id/code mismatch in that array**: `DYE-4471-B` carries code `DYE-1180` while `DYE-4471-Y` carries code `DYE-4471`. The `id` prefix is **not** a reliable key — verification must use `code`. Preserve the mismatch; it is a genuine trap worth testing against
- Fault switches are a control surface on the dummies, not on the station. The station must have no awareness that faults can be injected

## Dependencies

### Requires
- 001-dummy-orgatex-api, 002-dummy-scale-api, 003-dummy-scanner, 004-dummy-printer

### Enables
- Every failure-handling story; the Step 23 five-component demo; the Step 29 end-to-end run

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Fault injected mid-weighing | The station degrades per the relevant FR; the scenario does not reset underneath it |
| Two faults at once (scanner + printer) | Both observable independently; no masking |
| Reload during an active session | Scenario resets; the station must detect its batch vanished and say so rather than hang |
| Fault cleared | Recovery is observable, so the status strip can return to healthy |

## Out of Scope

- The station's response to each fault — owned by the respective adapter units
- Performance or load scenarios
