---
id: 005-batch-context
unit: 007-batch-management
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-batch-context

## User Story

**As a** dyehouse operator
**I want** the batch I am working on named on screen at all times
**So that** I can confirm I am weighing for the right machine before I pour anything

## Requirements

FR-04 · NFR-08 · NFR-06

## Acceptance Criteria

- [ ] **Given** an active batch, **When** any view is shown, **Then** the top bar displays batch id, order, machine and shade
- [ ] **Given** an active batch, **When** the station restarts, **Then** the same context is restored (NFR-06)
- [ ] **Given** no active batch, **When** the shell renders, **Then** the context area shows an explicit no-batch state
- [ ] **Given** the context, **When** read at arm's length, **Then** it is legible without leaning in (NFR-08)

## UI/UX Impact

The persistent top bar, present across all three views. This is the operator's standing answer to "what am I doing?" — it must never be empty or stale while a batch is active.

## API Dependencies

`003-orgatex-integration` story 001. Exposes `BatchContextView`.

## Test Expectations

- Context asserted present in all three views
- A restart test asserting context restoration
- A no-batch state test
- Legibility verified at Step 28 UI validation

## Technical Notes

- Persisting the active batch locally is what makes both this and NFR-06 work — the context survives because the batch pointer is on disk, not in a React state tree
- Machine and shade matter most: weighing the right recipe for the wrong machine is the error this display prevents

## Dependencies

### Requires
- 003-select-batch-by-scan or 004-select-batch-by-touch

### Enables
- 012 shell top bar, 009 session resume

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Batch deleted upstream while active | Context retained and the discrepancy reported; **not silently cleared** |
| Context fields missing from the MES payload | Rendered as unknown rather than blank, so the gap is visible |
| Very long shade name | Truncated with the full value available, never pushing the layout |

## Out of Scope

- Component-level context — unit 008
