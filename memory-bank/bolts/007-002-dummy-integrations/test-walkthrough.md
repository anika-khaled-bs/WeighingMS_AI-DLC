---
stage: test
bolt: 007-002-dummy-integrations
created: 2026-12-22T14:50:00Z
---

## Test Report: Seed Scenario and Fault Injection

### Result

| Gate | Result |
|------|--------|
| Tests | **82 passed / 82** (14 new) |
| Typecheck | clean |
| Lint | clean |
| Live faults | all five verified over HTTP |

### Coverage

| Requirement | Test |
|---|---|
| Seed fidelity | All five components asserted against documented target, tolerance and unit; plus lots, containers and both tare values |
| FR-02 | Batches in several statuses, so refusal has something to refuse |
| **FR-31** | Faulted OrgaTEX returns **503**, so the adapter falls back on transport failure alone |
| **FR-30** | Faulted scale reports disconnected |
| **FR-33** | Faulted scanner refuses with 503, distinct from a 400 bad payload |
| **FR-32** | Faulted printer refuses **while the batch data path stays untouched** — the half of FR-32 that matters |
| **FR-14** | Calibration asserted as a *separate* state: `inCalibration: false, connected: true` |
| Independence | Two simultaneous faults, neither masking the other, with an unfaulted device still working |
| Recovery | Cleared fault works again without a restart |
| Repeatability | Reload clears faults **and** restores the devices; two reloads yield byte-identical recipe payloads |

### Evidence

- `docs/evidence/STEP-17-dummy-data.json` — 363 lines, the full scenario as served
- `docs/evidence/STEP-18-api-tests.txt` — all five faults applied live, each symptom
  captured, then reload restoring service

### Unit 002 is now complete

All four dummies plus the scenario. Workbook Steps 16–18 are covered.
