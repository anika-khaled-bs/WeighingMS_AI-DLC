---
id: 004-scale-capability-registry
unit: 004-scale-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 004-scale-capability-registry

## User Story

**As a** dyehouse operator
**I want** the station to know what each connected scale can do and route me to the right one
**So that** the scale badge on screen matches the instrument I am actually standing at

## Requirements

FR-12 · FR-15 · IR-07

## Acceptance Criteria

- [ ] **Given** configured scales, **When** the registry is read, **Then** each reports id, label, capacity, resolution and connection state
- [ ] **Given** a component and the registry, **When** routing runs, **Then** the kernel's selection rule (story 001/004) picks the scale and the session is opened **on that scale**
- [ ] **Given** a switch from a 3 kg to a 32 kg component, **When** it occurs, **Then** the stream switches source and the badge text changes
- [ ] **Given** the registry, **When** the deployment changes, **Then** scales are **configuration, not code** — adding a third scale is not a release
- [ ] **Given** a selected scale, **When** it is not connected, **Then** routing fails explicitly rather than streaming from the wrong instrument

## UI/UX Impact

The scale badge in view 2 (`3 kg precision` / `32 kg floor`). The switch when the operator reaches Sodium Sulphate is **Workbook Step 21 evidence** — visible proof that scale selection is real and not a label.

## API Dependencies

`002-dummy-integrations` story 002 — both dummy scales.

## Test Expectations

- Registry contents asserted against configuration
- Routing asserted for all five seed components
- **A switch test**: Yellow RGB (3 kg) → Sodium Sulphate (32 kg), asserting the stream source changed — not just the label
- A disconnected-scale test asserting explicit failure

## Technical Notes

- The kernel owns the **rule**, this unit owns the **registry and the routing** — the split that keeps the kernel I/O-free
- Capacity here is physical instrument capacity. It is **not** the progress bar's axis maximum (Finding 10.5); keep the two names distinct in code or they will be confused
- Streaming from the wrong scale is a silent correctness failure — the number looks plausible. Hence explicit failure over fallback

## Dependencies

### Requires
- 001-live-weight-stream, 001/004-scale-selection-rule

### Enables
- 009 component progression, 012 scale badge

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Both scales disconnected | All weighing blocked with a clear reason |
| A scale reports a capacity differing from configuration | Device value wins and the mismatch is logged |
| Switch mid-component | Not permitted; the active component stays on its scale |
| Third scale added | Routing accommodates it with no code change |

## Out of Scope

- The selection rule itself — unit 001
- Physical scale drivers
