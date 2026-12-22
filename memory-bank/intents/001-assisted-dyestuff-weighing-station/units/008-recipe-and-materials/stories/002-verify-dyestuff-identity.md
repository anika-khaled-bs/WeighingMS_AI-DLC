---
id: 002-verify-dyestuff-identity
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 002-verify-dyestuff-identity

## User Story

**As a** dyehouse operator
**I want** the station to check the dyestuff I picked up is the one the recipe calls for
**So that** a wrong dye is caught before it goes in the container, not after the fabric comes out the wrong colour

## Requirements

FR-07 · NFR-13 · BR-P5

## Acceptance Criteria

- [ ] **Given** an active component, **When** the correct dyestuff is scanned, **Then** verification passes and weighing is enabled
- [ ] **Given** an active component, **When** a **different** dyestuff is scanned, **Then** verification fails, weighing stays disabled, and the message names both the expected and the scanned material
- [ ] **Given** verification, **When** matching, **Then** it matches on the **`code` field** — the `id` prefix is unreliable
- [ ] **Given** a failed verification, **When** it occurs, **Then** it is **audited** — a wrong-dye attempt is exactly the event quality will want
- [ ] **Given** no verification, **When** weighing is attempted, **Then** it is refused — verification is a **precondition, not a warning**

## UI/UX Impact

The component identity header in view 2 and its verification state. Weighing must be visibly gated until verification passes, so the operator understands why the station is not responding yet.

## API Dependencies

`005-scanner-integration` story 002 (classified dyestuff), `003-orgatex-integration` story 002 (masters).

## Test Expectations

- Correct scan enables weighing
- Wrong scan blocks it with both materials named
- **The id/code regression test**: scanning `DYE-1180` while `DYE-4471-Y` is active must **fail**. Matching on the `id` prefix `DYE-4471` would wrongly pass, since `DYE-4471-B` carries code `DYE-1180`. This is the single highest-value test in the unit
- An audit test on failed verification

## Technical Notes

- **The seed data's id/code mismatch makes this concrete**: `DYE-4471-B` has code `DYE-1180`; `DYE-4471-Y` has code `DYE-4471`. Prefix matching passes the wrong material. Preserve the mismatch in the seed set — it is the cheapest proof the key is right
- Gating weighing rather than warning is the point of FR-07. A warning that can be dismissed is not verification
- Failed attempts are audited because the pattern of wrong-dye attempts is operationally meaningful

## Dependencies

### Requires
- 001-load-recipe, 005/002-scan-classification

### Enables
- 003-capture-lot, 009 weighing start

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Correct dyestuff, wrong lot | Identity passes; **lot capture is story 003** and handled separately |
| Dyestuff in the recipe but not this component | Rejected for this component, naming the component it belongs to |
| Verification then a different material swapped in | Not detectable by the station; flagged as a residual process risk, not silently assumed away |
| Re-scanning the same correct material | Idempotent |
| Scanner unavailable | Fallback per 005/003, **audited as a manual verification** |

## Out of Scope

- Lot and expiry — story 003
- Container — story 004
