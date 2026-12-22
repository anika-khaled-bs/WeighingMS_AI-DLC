---
id: 005-component-rail
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 005-component-rail

## User Story

**As a** dyehouse operator
**I want** the whole component list visible with my progress through it
**So that** I can see what is done, what I am on, and what is still coming

## Requirements

**FR-06** · FR-24 · NFR-08

## Acceptance Criteria

- [ ] **Given** a loaded recipe, **When** the rail renders, **Then** every component appears with name, colour, target and state
- [ ] **Given** component states, **When** rendered, **Then** **done**, **active** and **pending** are visually distinct
- [ ] **Given** a confirmed component, **When** the rail updates, **Then** it shows done **with its actual value**
- [ ] **Given** progression, **When** a component is confirmed, **Then** the rail updates and the next component becomes visibly active
- [ ] **Given** a done component, **When** touched, **Then** **nothing happens** — done is terminal
- [ ] **Given** the rail, **When** rendered, **Then** every value comes from the API (Rule 5)

## UI/UX Impact

The left rail of view 2 and the operator's sense of progress through the batch. Its five-state progression is the backbone of the **Step 23 continuous demo recording**.

## API Dependencies

`008-recipe-and-materials` story 001 and `009-weighing-session` story 005, via `ComponentRailView`.

## Test Expectations

- Rail rendered from API data for all five seed components
- A state-transition test across a full batch
- A touch-a-done-component test asserting no effect
- A colour-swatch test proving colours come from master data, not CSS constants
- Visual comparison at Step 28

## Technical Notes

- The prototype's `select()` returns early for `done` components (line 719) — behaviour, honoured here. Reopening a confirmed component would contradict DR-02
- Colours come from **master data**, so the rail is MES-driven. Hard-coding them would be a Rule 5 violation hiding in plain sight as styling
- Rail state is derived from the server's projection; the UI keeps no independent copy

## Dependencies

### Requires
- 008/001-load-recipe, 009/005-component-progression

### Enables
- 006-weigh-readout, the Step 23 demo

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Many components | Rail scrolls, keeping the active one in view **automatically** |
| Component quit | Returns to pending, visibly |
| Component confirmed by override | Shown as overridden, **distinct from a clean done** |
| Colour missing from master data | Neutral swatch, not a crash |

## Out of Scope

- Progression rules — unit 009
