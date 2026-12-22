---
id: 001-exact-decimal-quantity
unit: 001-weighing-kernel
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-exact-decimal-quantity

## User Story

**As a** dyehouse operator
**I want** every weight the station handles to be the exact number the scale reported
**So that** the recorded consumption matches what physically went into the container, with no drift from arithmetic

## Requirements

FR-13 · **NFR-16** (dominant constraint) · DR-01

## Acceptance Criteria

- [ ] **Given** a quantity of `0.1 g` and another of `0.2 g`, **When** they are added, **Then** the result is exactly `0.3 g` — not `0.30000000000000004`
- [ ] **Given** a target of `24.000 kg`, **When** it is stored and read back, **Then** the trailing zeros survive and the value is byte-identical
- [ ] **Given** source code anywhere in the product, **When** a `number` is used as a quantity, **Then** the build fails — a quantity is only expressible through the branded `Quantity` type
- [ ] **Given** two quantities in different units, **When** compared or added without explicit conversion, **Then** the type system rejects it at compile time

## UI/UX Impact

None directly — no screen. Every displayed figure in all three views is produced from this type, so an error here is visible everywhere at once.

## API Dependencies

None. Pure library, zero I/O, no network. This is why it is Wave 1 and built first.

## Test Expectations

- Unit tests over the classic float traps: `0.1 + 0.2`, `1.005` rounding, `35.322` accumulation
- A property test: sum of the five seed components equals `35.3221 kg` regardless of addition order
- A lint test proving the ESLint `no-restricted-syntax` rule actually fires on a float quantity

## Technical Notes

- `decimal.js` behind a branded `Quantity` type; the raw library type is never exported
- Persistence as `TEXT`, never `REAL` — SQLite's `REAL` is IEEE-754 and would undo this on the first write
- No ORM, so no layer can silently coerce the column back to a float

## Dependencies

### Requires
- None — first story in the build

### Enables
- Every other story in the product. Nothing involving a weight can be correct before this is

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Negative weight from a scale below zero | Representable; rejection is a scale-integration concern, not an arithmetic one |
| Value with more decimals than the unit's precision | Carried exactly; rounding happens only at display |
| `kg` added to `g` | Compile error, not a silent conversion |
| Division producing a recurring decimal | Explicit precision and rounding mode required at the call site |

## Out of Scope

- Display formatting — story 002
- Tolerance comparison — story 003
