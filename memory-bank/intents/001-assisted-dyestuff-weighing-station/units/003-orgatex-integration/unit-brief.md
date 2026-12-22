---
unit: 003-orgatex-integration
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: OrgaTEX Integration

## Purpose

Be the **only** part of WeighingMS that knows OrgaTEX exists (**IR-07**). Read the batch queue, recipe,
dyestuff master and tolerance rules into a clearly-separated cache; post actual consumption and weighing
status back idempotently; and keep the station working when the link is down (**D-02**, NFR-03, AC-09).

## Scope

### In Scope

- The OrgaTEX adapter and its wire contract
- Read-only cache of OrgaTEX-mastered data, kept visibly separate from mastered tables (DR-03)
- Cache refresh on schedule and on demand
- Idempotent posting of actual consumption (IR-05) and weighing status (IR-06)
- The `SYNC_ENTRY` queue, retry policy and ordering
- Link health reporting for the status strip

### Out of Scope

- Batch eligibility rules — `007-batch-management` decides what may be selected
- Recipe modelling — `008-recipe-and-materials` owns the domain shape
- Deciding *when* to post — `009-weighing-session` confirms; this unit delivers
- Any knowledge of scales, scanners or printing

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-26 | Post actual consumption to OrgaTEX | Must |
| FR-31 | OrgaTEX unavailable — continue weighing, sync later | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `CachedBatch` | OrgaTEX batch header, cached | batch id, order, machine, fabric/lot, shade, component count, status, fetched-at |
| `CachedRecipe` | Component list, cached | batch id, ordered lines, fetched-at |
| `ConsumptionPost` | One component's actual consumption | batch id, component code, target, actual, tolerance result, lot, container, operator, timestamps |
| `SyncEntry` | A pending outbound post | payload, attempt count, last error, state |
| `LinkHealth` | Connection state | reachable, last success, pending count |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `fetchQueue` | Pull the batch queue | — | `CachedBatch[]` |
| `fetchRecipe` | Pull one batch's recipe | batch id | `CachedRecipe` |
| `refreshMasters` | Pull dyestuff master + tolerance rules | — | cache updated |
| `enqueueConsumption` | Durably queue a confirmed record | `ConsumptionPost` | `SyncEntry` id |
| `drainQueue` | Post pending entries, idempotently | — | per-entry result |
| `health` | Link state for the status strip | — | `LinkHealth` |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **5** |
| Must | 5 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-read-batch-queue** — the station to fetch the current batch queue from OrgaTEX — *Must* — ✅ GENERATED
- [ ] **002-read-recipe-and-masters** — the station to fetch the recipe and material master data for the batch I selected — *Must* — ✅ GENERATED
- [ ] **003-post-actual-consumption** — the actual dispensed quantities posted back to OrgaTEX when a batch completes — *Must* — ✅ GENERATED
- [ ] **004-offline-sync-queue** — to keep weighing when OrgaTEX is down, with everything sent once it returns — *Must* — ✅ GENERATED
- [ ] **005-integration-health** — to see at a glance whether the station is talking to OrgaTEX and how fresh its data is — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 001 weighing-kernel | Parse quantities off the wire as decimals |
| 010 audit-and-traceability | Every sync attempt and outcome is audited |
| 002 dummy-integrations | *Runtime* — the Dummy OrgaTEX API is the current target |

### Depended By

| Unit | Reason |
|------|--------|
| 007 batch-management | Source of the queue |
| 008 recipe-and-materials | Source of recipes and masters |
| 009 weighing-session | Destination for confirmed consumption |
| 012 station-ui | Link status on the strip |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| OrgaTEX MES | Batches, recipes, masters, consumption sink | **High** — no interface document exists (pin Q6, *"blocking"*). A-01 unconfirmed |

---

## Technical Context

### Suggested Technology

Fastify route layer over an adapter port. `better-sqlite3` for cache and queue tables. Retry with backoff;
no external queue broker — a single station does not warrant one.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| OrgaTEX (dummy today, real later) | API | HTTP JSON |
| Station units | Internal | Function calls over the adapter port |

### Data Storage

| Data | Type | Retention |
|------|------|-----------|
| Cached batches, recipes, masters | SQLite, `TEXT` quantities | Refreshed; never authoritative (DR-03) |
| `SYNC_ENTRY` | SQLite | Until acknowledged, then retained for audit |

---

## Constraints

- **IR-07** — no unit outside this one may know the OrgaTEX wire format. The adapter port is the only
  exported surface.
- **C-01 / C-02** — OrgaTEX stays the source of truth and is never modified. This unit reads, and appends
  consumption; nothing else.
- **DR-03** — cached data is never treated as authoritative. Cache tables are named and grouped so the
  distinction is structural, not documentary.
- **Idempotency is mandatory** — posting is keyed by batch + component. A retry after an unacknowledged
  success must not create a second consumption record.
- Quantities cross this boundary as **decimal strings** (B6).
- **Ordering guarantee**: a record is durable locally *before* the operator is told it was confirmed
  (NFR-05); posting happens after, asynchronously. The operator never waits on the network.

---

## Success Criteria

### Functional

- [ ] Queue and recipe for B-24187 load from the Dummy OrgaTEX API into the cache
- [ ] A confirmed component posts actual consumption and is acknowledged
- [ ] With OrgaTEX offline, a **full batch** is weighable and every record queues (AC-09)
- [ ] On reconnection the queue drains in order, with no duplicates
- [ ] Posting the same record twice produces one consumption record

### Non-Functional

- [ ] Batch selection responds within 3 s online (NFR-02)
- [ ] Zero confirmed records lost across a forced process kill mid-post (NFR-05)

### Quality

- [ ] Contract tests shared with `002-dummy-integrations`
- [ ] Adapter port has a second, in-memory implementation proving replaceability
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-003-1 | DDD | Model the adapter port and cache boundary; **ADR on cache-vs-master separation** |
| bolt-003-2 | DDD | Read path — queue, recipe, masters, refresh |
| bolt-003-3 | DDD | Write path — idempotent consumption posting |
| bolt-003-4 | DDD | `SYNC_ENTRY` queue, retry, ordering, offline behaviour |

---

## Notes

This unit absorbs the product's largest external uncertainty. The brief's own assumption A-01 is unconfirmed
and procurement *"says OrgaTEX will provide data but is not certain"* (prototype pin Q6). Everything upstream
of batch selection is therefore unverified.

The response is structural rather than optimistic: confine the uncertainty to one unit, define the interface
we expect in `002-dummy-integrations`, and make the swap a configuration change. If the real interface turns
out to be a flat file drop, a SOAP endpoint or a database view, exactly one unit is rewritten.
