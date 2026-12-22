---
id: 009-function-keys-and-touch
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 009-function-keys-and-touch

## User Story

**As a** dyehouse operator
**I want** the main actions on physical function keys and on targets I can hit with gloves
**So that** I can work the station without precise touches on a dirty screen

## Requirements

**FR-35** · **NFR-07** · NFR-09

## Acceptance Criteria

- [ ] **Given** view 2, **When** F1–F4 are pressed, **Then** each performs its labelled action
- [ ] **Given** a function key, **When** its action is unavailable, **Then** the key does nothing and the label shows it as unavailable
- [ ] **Given** every interactive element, **When** measured, **Then** its target is **at least 15 mm** (NFR-07)
- [ ] **Given** any action, **When** invoked by key rather than touch, **Then** it passes through the **same authorisation and the same server-side checks**
- [ ] **Given** the station, **When** operated entirely by keyboard, **Then** every action is reachable
- [ ] **Given** focus, **When** moved by keyboard, **Then** it is **visibly indicated**

## UI/UX Impact

The function-key row in view 2. **The prototype has labels only — there is no `keydown` listener anywhere in the file** (Finding 3.1), so this is entirely new behaviour. On a dyehouse panel, physical keys are more reliable than a touchscreen with dye on it.

## API Dependencies

Invokes the same endpoints as the corresponding buttons — no key-specific API.

## Test Expectations

- One test per key asserting its action and a **state-identical result to pressing the button**
- A disabled-key test
- **A measured touch-target audit across every interactive element** — part of Step 28
- **An authorisation test via the key path**, since keys are the likeliest route to an unguarded action
- A full keyboard-only Playwright traversal

## Technical Notes

- **Security — function keys are a second input path to the same actions.** If authorisation lives in button handlers, the key path ships unguarded. Both must converge on the same guarded operation, which is why 006/004 centralises the decision.
- 15 mm is a **physical** measure and depends on panel DPI — the test must convert, not assume a pixel count.
- Key-to-action mapping is configuration: the real panel's key layout is not yet known.
- Focus indication matters beyond accessibility here — an operator using keys needs to see where they are before committing to a confirm.

## Dependencies

### Requires
- 006-weigh-readout, 008-completion-view, 006/004-role-authorisation

### Enables
- Full keyboard operability; the Step 28 validation

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Function key pressed while a modal is open | Routed to the modal, not the view behind it |
| Key pressed during an unconfirmable state | No action; the label reflects unavailability |
| Key held down | One action, not a repeat — a repeating confirm would be dangerous |
| Browser-reserved key (F5, F11) | Handled where possible; the mapping avoids reserved keys |
| Key pressed while the scale is unavailable | Same refusal as the button, with the same reason |

## Out of Scope

- Physical keypad hardware configuration
- Screen-reader support beyond focus and labelling — not a stated requirement
