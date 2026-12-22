---
unit: 008-recipe-and-materials
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Recipe and Materials

## Purpose

Own **what is being weighed**: the recipe and its ordered components, each component's target, unit and
tolerance *values*, and the material identity that makes a weighing traceable — dyestuff, lot, container and
tare.

## Scope

### In Scope

- Recipe model and the ordered component list for a batch (FR-05)
- Per-component target, unit and tolerance **as data** (the rule lives in unit 001)
- Dyestuff master and **identity verification before dispensing** (FR-07)
- Dyestuff lot capture (FR-08)
- Container identity (FR-09) — WeighingMS-mastered
- Tare resolution per container (FR-10)

### Out of Scope

- Tolerance **evaluation** — `001-weighing-kernel`
- Executing a tare command on the scale — `004-scale-integration`
- Which batch is selected — `007-batch-management`
- Progression through components — `009-weighing-session`

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-05 | Retrieve the recipe and component list | Must |
| FR-07 | Verify dyestuff identity before dispensing | Must |
| FR-08 | Capture the dyestuff lot | Must |
| FR-09 | Identify the container | Must |
| FR-10 | Apply container tare | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `Recipe` | Component list for a batch | batch id, shade, ordered components |
| `RecipeComponent` | One line to be weighed | sequence, dyestuff code, name, target (`Quantity`), unit, tolerance (`Quantity`), display colour |
| `Dyestuff` | Material master | code, name, colour, class (dye / auxiliary) |
| `DyestuffLot` | Provenance of the material actually used | lot id, dyestuff code, captured-at |
| `Container` | Vessel the material is dispensed into | container id, tare (`Quantity`), class |
| `MaterialVerification` | Result of the identity check | expected, scanned, match, reason |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `loadRecipe` | Recipe for a batch, from the cache | batch id | `Recipe` |
| `verifyDyestuff` | Does the scanned material match the active component? | component, scanned identifier | `MaterialVerification` |
| `captureLot` | Record the lot in use | component, lot id | `DyestuffLot` |
| `identifyContainer` | Resolve a container and its tare | scanned identifier | `Container` |
| `resolveTare` | Tare for this component's container | component, container | `Quantity` |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **5** |
| Must | 5 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-load-recipe** — the component list for my batch loaded in the order I must weigh it — *Must* — ✅ GENERATED
- [ ] **002-verify-dyestuff-identity** — the station to check the dyestuff I picked up is the one the recipe calls for — *Must* — ✅ GENERATED
- [ ] **003-capture-lot** — the specific lot of each dyestuff recorded against the batch — *Must* — ✅ GENERATED
- [ ] **004-identify-container** — the station to know which container I am weighing into — *Must* — ✅ GENERATED
- [ ] **005-apply-tare** — the container's weight taken off before I start pouring — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 001 weighing-kernel | Targets, tolerances and tares are `Quantity` |
| 003 orgatex-integration | Source of cached recipes and dyestuff master |
| 005 scanner-integration | Lot and container capture; dyestuff verification scan |
| 007 batch-management | A recipe is loaded for the selected batch |

### Depended By

| Unit | Reason |
|------|--------|
| 009 weighing-session | The component being weighed and its tare |
| 012 station-ui | Component rail, weigh header, tolerance caption |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| OrgaTEX *(via unit 003)* | Recipe, dyestuff master, tolerance values | High — unconfirmed what can be read (pin Q10); tolerance origin unknown (pin Q24) |

---

## Technical Context

### Suggested Technology

Domain layer over the OrgaTEX cache, plus WeighingMS-mastered container tables.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| OrgaTEX cache | Internal | Read through unit 003's port |
| Scanner | Internal | Typed identifiers from unit 005 |

### Data Storage

| Data | Type | Ownership |
|------|------|-----------|
| Recipe, components, tolerance values | SQLite, `TEXT` quantities | **OrgaTEX-mastered** — read-only cache |
| Dyestuff master | SQLite | **OrgaTEX-mastered** — read-only cache |
| Dyestuff lot | SQLite | OrgaTEX if available, else **WeighingMS** |
| Container master and tare | SQLite | **WeighingMS-mastered** |

---

## Constraints

- Quantities are stored as `TEXT` and hydrated straight to `Decimal` — no ORM, no `REAL` columns (NFR-16,
  `data-stack.md`).
- **Tolerance is data, not a formula.** The five seed components sit at 0.48–0.53% of target, which looks
  like a 0.5% rule — but that is **inference, not a stated rule** (pin Q24). The entity supports
  `ABSOLUTE` / `PERCENT` / `BANDED`; only `ABSOLUTE` is populated.
- Cached OrgaTEX tables are kept **visibly separate** from WeighingMS-mastered tables, so ownership is
  structural rather than documentary (DR-03).
- Identity verification must happen **before** dispensing begins, not at confirmation — a wrong dyestuff
  discovered at confirm time has already been poured.
- Component order comes from the recipe and is not re-sorted by the station.

---

## Success Criteria

### Functional

- [ ] The five seed components load for B-24187 with exact targets, units and tolerances
- [ ] Mixed units within one recipe (3 × g, 2 × kg) are handled without conversion loss
- [ ] A scanned dyestuff that does not match the active component is refused with a reason
- [ ] Lot and container are captured and attached to the weighing record
- [ ] Tare resolves correctly per container class (214 g dye containers, 1.850 kg auxiliary containers)

### Non-Functional

- [ ] No quantity is ever represented as a `number` or stored as `REAL`
- [ ] Recipe load contributes under 1 s to the 3 s selection budget (NFR-02)

### Quality

- [ ] Every seed component is a test fixture with exact expected values
- [ ] Ownership separation is visible in the schema and asserted by a test
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-008-1 | DDD | Model recipe, component and dyestuff; **ADR on tolerance representation (ABSOLUTE/PERCENT/BANDED)** |
| bolt-008-2 | DDD | Recipe load from cache with decimal fidelity |
| bolt-008-3 | DDD | Dyestuff identity verification before dispensing |
| bolt-008-4 | DDD | Lot capture, container identity and tare resolution |

---

## Notes

Two details from the prototype are worth carrying deliberately.

First, the seed data has an **`id`/`code` mismatch**: `DYE-4471-B` carries code `DYE-1180` while
`DYE-4471-Y` carries code `DYE-4471` (prototype lines 678, 680). The `id` prefixes are not a reliable key —
**use `code`**. Inheriting `id` as the identifier would make the Blue and Yellow components collide on a
prefix match.

Second, **tare follows the brief, not the prototype**. The prototype supplies tare as pre-loaded per-component
data with no tare command anywhere, which is a mock's convenience rather than a design. This unit resolves the
tare *value*; unit 004 executes the tare *command* on the scale. Whether tare is read from the scale or from
master data remains open (pin Q29).
