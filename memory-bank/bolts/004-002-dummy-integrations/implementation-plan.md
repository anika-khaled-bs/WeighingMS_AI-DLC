---
stage: plan
bolt: 004-002-dummy-integrations
created: 2026-12-22T05:20:00Z
---

## Implementation Plan: Dummy OrgaTEX

### Objective

A standalone Dummy OrgaTEX service: batch queue, batch detail, recipe, and an
idempotent consumption endpoint. Serves every figure the station displays, over HTTP.

### Deliverables

| Path | Purpose |
|------|---------|
| `packages/dummies/src/scenario/seed.ts` | **The only place scenario data exists** (Rule 5) |
| `packages/dummies/src/scenario/store.ts` | Mutable state, reloadable; idempotency map |
| `packages/dummies/src/orgatex/routes.ts` | The four Step 16 endpoints plus inspection |
| `packages/dummies/src/app.ts` · `server.ts` | Fastify app and entrypoint, own port |

### Dependencies

None. Wave 1. Deliberately does **not** depend on `001-weighing-kernel` (D-08), so a
kernel arithmetic bug cannot be masked by a dummy sharing the same arithmetic.

### Technical Approach

A separate Fastify service on port 4001, startable and stoppable independently of the
station — that independence is what makes the IR-07 adapter swap demonstrable rather
than notional.

Quantities are **strings** on the wire. JSON numbers are IEEE-754 doubles, so a
decimal that survived storage would be destroyed in transit (NFR-16).

The seed is deep-copied on load, so a posting cannot mutate the fixture and the second
run of a demo matches the first.

### Acceptance Criteria

- Four Step 16 endpoints respond with the Step 17 scenario
- All five seed components, in sequence, with exact decimals
- Consumption posting idempotent on `idempotencyKey`
- No seed value hard-coded anywhere in station source
