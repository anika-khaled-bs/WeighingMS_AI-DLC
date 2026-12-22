---
id: 002-scan-classification
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-scan-classification

## User Story

**As a** dyehouse operator
**I want** the station to recognise what I just scanned and reject anything that does not belong
**So that** scanning the wrong label tells me so immediately, instead of being accepted as something it is not

## Requirements

FR-07 · FR-09 · FR-03 · FR-28

## Acceptance Criteria

- [ ] **Given** a scanned payload, **When** classified, **Then** it resolves to badge, batch, dyestuff, container or **unrecognised**
- [ ] **Given** an unrecognised payload, **When** classified, **Then** it is **rejected with a message naming what was expected**, not silently ignored
- [ ] **Given** a payload valid for one kind but scanned where another is expected, **When** classified, **Then** it is rejected as the wrong kind — stating which kind it actually was
- [ ] **Given** classification rules, **When** they must change, **Then** they are **configuration, not code** — real label formats are unknown and will differ
- [ ] **Given** a dyestuff scan, **When** matched, **Then** matching uses the **`code` field, not the `id` prefix**

## UI/UX Impact

Produces the rejection messaging the operator reads when a scan fails. "Not recognised" is useless at a scale; "expected a container label, got a dyestuff label" tells them what to do next.

## API Dependencies

`002-dummy-integrations` story 003 for payloads, and cached master data from `003-orgatex-integration` story 002 for matching.

## Test Expectations

- A table test over all seed payload kinds plus an unrecognised one
- A wrong-kind test asserting the message names the actual kind
- **A regression test on the id/code mismatch**: `DYE-4471-B` carries code `DYE-1180` and `DYE-4471-Y` carries code `DYE-4471` — classifying on the `id` prefix would match the wrong component, and this test is what catches it
- A configuration test proving format rules are swappable

## Technical Notes

- **The id/code mismatch in the seed data is a real trap, not a typo to clean up.** Preserve it; it is the cheapest available proof that matching is keyed correctly
- Label formats at FCI are unknown (pin Q18 family). Configuration-driven classification keeps the unknown from becoming a code change
- Classification is a pure function over configuration plus cached masters, so it is testable without hardware

## Dependencies

### Requires
- 001-scan-intake, 003/002-read-recipe-and-masters

### Enables
- 006 badge login, 007 batch selection by scan, 008 identity verification

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Payload matching two kinds | Deterministic precedence in configuration; never ambiguous at runtime |
| Dyestuff code not in the current recipe | Classified as a dyestuff **but rejected for this component** — two distinct failures |
| Container id unknown to master data | Rejected as unknown container |
| Badge format changed at the customer site | Configuration change only |
| Case or whitespace differences | Normalised before matching |

## Out of Scope

- Authentication decisions — unit 006
- Whether a batch is selectable — unit 007
