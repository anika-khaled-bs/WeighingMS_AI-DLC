---
stage: plan
bolt: 007-002-dummy-integrations
created: 2026-12-22T14:30:00Z
---

## Implementation Plan: Seed Scenario and Fault Injection

### Objective

One reloadable scenario plus switches that fault each device, so every failure
requirement is demonstrable rather than theoretical.

### Deliverables

| Path | Purpose |
|------|---------|
| `src/scenario/faults.ts` | Fault switches, scenario export, reload |
| `docs/evidence/STEP-17-dummy-data.json` | The scenario as served |

### Technical Approach

Five independent switches: `orgatex`, `scale`, `scanner`, `printer`, `calibration`.

`scale` and `calibration` are **separate** because FR-30 (disconnected) and FR-14
(out of calibration) demand different operator actions; one switch would make them
indistinguishable in testing.

OrgaTEX is faulted by an `onRequest` hook returning 503, not by a device flag — an
unreachable MES is a transport condition, not a device state.

### Acceptance Criteria

- B-24187 with all five components at documented values, lots, containers, tares
- Batches in several statuses so FR-02 has something to refuse
- Each switch produces the station-observable symptom
- Reload resets everything, so demos are repeatable
