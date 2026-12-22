---
id: 001-dummy-orgatex-api
unit: 002-dummy-integrations
intent: 001-assisted-dyestuff-weighing-station
status: complete
priority: must
created: '2026-12-21T09:58:00Z'
assigned_bolt: null
implemented: true
---

# Story: 001-dummy-orgatex-api

## User Story

**As a** developer building against an MES that does not exist in this environment
**I want** a standalone Dummy OrgaTEX service serving batches, recipes and material masters over HTTP
**So that** the station can be built and demonstrated end-to-end without FCI's real MES, and swapped onto it later without touching the station

## Requirements

IR-07 · **Lab Rule 5** (dummy integrations are real development artifacts) · DR-03 · C-02

## Acceptance Criteria

- [ ] **Given** the dummy is running, **When** the batch queue is requested, **Then** it returns batches with id, order, machine, shade and status as JSON
- [ ] **Given** a batch id, **When** its recipe is requested, **Then** it returns the component list with targets, tolerances, units and lot references
- [ ] **Given** a consumption posting, **When** it is received, **Then** it is accepted, stored and retrievable — so the write-back is **inspectable** as Step 26 evidence
- [ ] **Given** the same posting sent twice with the same idempotency key, **When** received, **Then** it is stored once
- [ ] **Given** the station's code, **When** searched, **Then** **no seed value appears anywhere in it** — every figure arrives over HTTP

## UI/UX Impact

None — it has no UI. Its effect on the UI is total, though: every batch, component, target and tolerance the operator sees originates here.

## API Dependencies

**This story creates the API others depend on.** It depends on nothing. That is why it is Wave 1 and why `003-orgatex-integration` cannot start before it.

## Test Expectations

- Contract tests on each endpoint's shape
- An idempotency test — the same key twice yields one stored record
- **A repository-wide test asserting no seed value is hard-coded in station source** — the mechanical guard for Rule 5
- Quantities served as **strings**, with a test proving a `1241.5` never arrives as a JSON float

## Technical Notes

- Separate Fastify service on its own port, not a module inside the station. It must be startable and stoppable independently, which is what makes the IR-07 swap demonstrable
- Quantities serialised as strings to protect NFR-16 across the wire. JSON numbers are IEEE-754 doubles — a decimal that survived the database would be destroyed in transit
- Deliberately **does not depend on `001-weighing-kernel`** (D-08), so a kernel arithmetic bug cannot be masked by a dummy sharing the same arithmetic

## Dependencies

### Requires
- None

### Enables
- All of `003-orgatex-integration`; transitively 007 and 008

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Unknown batch id | 404 with a typed error body, not an empty 200 |
| Consumption posted for a batch that does not exist | Rejected — the dummy enforces referential integrity, or it will hide bugs |
| Malformed posting | 400 with the offending field named |
| Concurrent postings | Serialised; no interleaved writes |

## Out of Scope

- The seed scenario content — story 005
- Fault injection — story 005
- The station's adapter — unit 003
