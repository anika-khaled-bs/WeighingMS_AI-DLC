---
stage: implement
bolt: 007-002-dummy-integrations
created: 2026-12-22T14:45:00Z
---

## Implementation Walkthrough: Seed Scenario and Fault Injection

### The constraint that shaped it

**This is a control surface on the dummies, not on the station.** The station must
have no awareness that faults can be injected; it observes only the symptom — a
stream that stops, a 503, an out-of-calibration flag — exactly as it would with real
hardware. If the station ever imported anything from `faults.ts`, the failure tests
would be proving the wrong thing.

### Decisions taken during implementation

**A faulted OrgaTEX returns 503, applied by an `onRequest` hook.** An unreachable MES
is a transport condition, not a device state, and the station's adapter should fall
back to cache and queue for sync (FR-31) on the strength of the transport failure
alone — not because the dummy politely explained itself.

**`scale` and `calibration` are separate switches.** A disconnected scale (FR-30) and
an uncalibrated one (FR-14) need different operator responses. Collapsing them would
let a test pass while the station conflated the two.

**`registerScenarioRoutes` is registered first** so its hook can intercept the
OrgaTEX routes before they handle anything.

**Reload clears faults as well as data**, and the tests assert the devices are
actually back rather than merely flagged clear — a reload that reset the flag but
left the model disconnected would be worse than no reload.

### Scope note

The repository-wide "no seed value in station source" check from story `002/001`
remains unwritten: there is still no station source to scan. Due when `packages/web`
exists.
