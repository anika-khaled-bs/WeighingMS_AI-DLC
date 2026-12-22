---
id: 001-scan-intake
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-scan-intake

## User Story

**As a** dyehouse operator
**I want** every scan to reach the station reliably
**So that** I can identify myself, a batch, a dyestuff and a container by scanning instead of typing with gloves on

## Requirements

FR-03 · FR-07 · FR-09 · FR-28 · IR-07

## Acceptance Criteria

- [ ] **Given** a scanner is connected, **When** a code is scanned, **Then** the station receives the payload with a timestamp
- [ ] **Given** a scan, **When** received, **Then** it is delivered as a **typed identifier**, not a bare string — so a batch id can never be used where a badge is expected
- [ ] **Given** all scanner access, **When** traced, **Then** it passes through one adapter port (IR-07)
- [ ] **Given** two scans in rapid succession, **When** received, **Then** both are processed in order with no loss
- [ ] **Given** a scan with no awaiting context, **When** received, **Then** it is discarded without error — not queued to fire later unexpectedly

## UI/UX Impact

Backs the scan prompt on view 1 and the verification prompts in view 2. Scanning is the primary input method for a gloved operator (NFR-07), so its reliability shapes whether the station is usable at all.

## API Dependencies

`002-dummy-integrations` story 003 (Dummy Scanner) — runtime.

## Test Expectations

- Delivery test: payload arrives intact and typed
- An ordering test under rapid repeated scans
- A no-context test asserting the scan is dropped, not deferred
- **A test asserting badge payloads never appear in logs** — a badge id is an authentication factor

## Technical Notes

- The scanner returns **only a string**; all meaning is added here. The dummy deliberately does not classify (unit 002 story 003) so this cannot be skipped
- Typed identifiers at the boundary prevent a whole class of confusion bugs — the compiler enforces that a scanned container id cannot satisfy a batch parameter
- **Scan payloads that are credentials must never be logged** (`coding-standards.md`)

## Dependencies

### Requires
- 002/003-dummy-scanner

### Enables
- 002-scan-classification; transitively 006, 007, 008

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Empty payload | Rejected with a scan error |
| Payload with control characters | Sanitised before any use; never interpolated raw |
| Very long payload | Rejected above a configured length |
| Duplicate scan within a debounce window | Collapsed to one — double-trigger is a common hardware behaviour |
| Scan during a modal prompt | Routed to the prompt, not the background view |

## Out of Scope

- Classification — story 002
- Unavailability — story 003
