---
id: 002-status-strip
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-status-strip

## User Story

**As a** dyehouse operator
**I want** the health of every device and link shown continuously
**So that** I can see the station is fully working before I start, and know immediately when it is not

## Requirements

**FR-34** · FR-30 · FR-31 · FR-32 · FR-33 · DR-03

## Acceptance Criteria

- [ ] **Given** any view, **When** rendered, **Then** the strip shows scale, scanner, printer and OrgaTEX state, plus pending sync count, language and clock
- [ ] **Given** a device state change, **When** it occurs, **Then** the strip reflects it **within 5 seconds**
- [ ] **Given** cached OrgaTEX data, **When** displayed, **Then** **cache age is shown** — "connected" and "serving stale recipes" are different states (DR-03)
- [ ] **Given** pending sync entries, **When** present, **Then** the count is visible
- [ ] **Given** a degraded state, **When** shown, **Then** it is distinguishable from both healthy and failed — three states, not two
- [ ] **Given** a flapping link, **When** it flaps, **Then** the strip is debounced and does not strobe

## UI/UX Impact

The persistent status strip. **This is the station's honesty surface**: every failure requirement (FR-30 to FR-33) surfaces here. Without fault injection its failure states would be untestable, which is why unit 002 story 005 exists.

## API Dependencies

`003-orgatex-integration` story 005, `004-scale-integration` story 005, `005-scanner-integration` story 003, `011-ticketing-and-printing` story 004 — combined into one `StatusStripView`.

## Test Expectations

- One test per device asserting the strip reflects a fault within 5 s
- A cache-age display test
- A pending-count test
- A debounce test under a flapping link
- **A combined test with two simultaneous faults**, asserting neither masks the other

## Technical Notes

- One projection served by the backend, not four independent polls from the browser — four polls at 5 s would be constant chatter for mostly unchanged data
- Cache age is the element most likely to be dropped under time pressure, and is exactly what makes DR-03 visible rather than theoretical
- Degraded-versus-failed matters: a reachable MES returning errors needs a different response than an unreachable one

## Dependencies

### Requires
- 001-station-shell, and the health stories of 003, 004, 005, 011

### Enables
- All failure-mode demonstrations; `STEP-30-failure-tests.md`

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| All devices faulted | All shown faulted; the strip stays readable rather than becoming a wall of red |
| Station just started, no contact yet | Shown as never-connected, distinct from stale |
| Clock drift | Displayed clock is the station's own, labelled as such |
| Strip itself fails to load | Fails visibly — a blank strip must never look like all-healthy |

## Out of Scope

- Device diagnostics or remediation
