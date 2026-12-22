---
id: 001-station-shell
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-station-shell

## User Story

**As a** dyehouse operator
**I want** a consistent frame around every screen showing my batch and my name
**So that** I always know which job and which identity the station is operating under

## Requirements

FR-04 · FR-28 · NFR-07 · NFR-08 · D-01

## Acceptance Criteria

- [ ] **Given** any view, **When** rendered, **Then** the top bar shows batch context and the operator chip
- [ ] **Given** the three views, **When** navigated between, **Then** the shell persists — it is not re-rendered per view
- [ ] **Given** the prototype's design tokens, **When** the shell is styled, **Then** the `--hmi-*` token set is **reused verbatim** (D-01)
- [ ] **Given** no active batch or session, **When** rendered, **Then** explicit empty states appear rather than blanks
- [ ] **Given** the shell, **When** inspected, **Then** it contains **no business rule and no hard-coded scenario data**

## UI/UX Impact

The persistent frame of the entire product. Reusing the prototype's tokens is what makes the built station recognisably the same artifact FCI reviewed — the Step 28 visual comparison depends on it.

## API Dependencies

`007-batch-management` story 005 (`BatchContextView`), `006-operator-identity` story 002 (`SessionView`).

## Test Expectations

- Shell present in all three views
- Empty states for no batch and no session
- **A source check asserting no seed value appears in any component** (Rule 5)
- Token fidelity verified at Step 28

## Technical Notes

- **D-01 governs**: the prototype's CSS and tokens are reused verbatim; **its JavaScript logic is rewritten from approved requirements and never copied**. The styling is the design; the logic is a demo
- The prototype's **harness** must not be carried over: screen switcher, simulate buttons, notes, question pins and footer are scaffolding, not product
- No component library — the HMI styling is the design and a library would fight it

## Dependencies

### Requires
- 007/005-batch-context, 006/002-session-persistence

### Enables
- Every other story in this unit

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Batch context unavailable | Explicit unknown state, never a stale batch |
| Session expires while a view is open | Shell reflects it and the view becomes unusable rather than silently stale |
| Very long shade or operator name | Truncated with the full value available; layout never shifts |
| Window resized or a different panel DPI | Layout holds; touch targets stay ≥15 mm physically |

## Out of Scope

- Status strip — story 002
- View contents — their own stories
