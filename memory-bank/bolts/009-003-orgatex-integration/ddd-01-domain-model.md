---
stage: model
bolt: 009-003-orgatex-integration
created: 2026-12-22T16:40:00Z
---

## Static Model: OrgaTEX adapter and batch cache

Story `001-read-batch-queue`. FR-01, IR-07, DR-03, C-01, C-02.

### Entities

- **`CachedBatch`**: identity `batchId`. A **projection of MES state**, not a
  WeighingMS entity — it has no lifecycle the station controls.

### Value Objects

- **`RemoteBatch`** · **`RemoteComponent`** · **`RemoteRecipe`** — the port's wire
  shapes. Quantities are decimal **strings**.
- **`BatchStatus`**: closed enumeration. An unknown value is **rejected, never
  coerced** — coercing to `RELEASED` would make an unschedulable batch selectable.
- **`OrgatexFailure`**: `UNREACHABLE` | `REJECTED` | `MALFORMED`. Three kinds because
  they demand three responses.
- **`QueueSnapshot`**: batches plus `refreshedAt`, `ageMs`, `servedFromCache`.

### Domain Services

- **`OrgatexPort`** — the IR-07 boundary. The only interface through which MES access
  occurs.
- **`BatchCache`** — `refresh` · `read` · `findBatch`.

### Repository Interfaces

`BatchCache` is the repository. There is no write path except refresh.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| O-1 | All MES access passes through `OrgatexPort` | IR-07. Enforced by an architectural test, not by custom |
| O-2 | Cached rows are never authoritative | DR-03, enforced three ways — see ADR-3 |
| O-3 | A refresh **replaces** | C-01. Retaining a withdrawn batch is the cache asserting what the MES denies |
| O-4 | Age is from the last **successful** contact | A failed poll must not make stale data look fresh |
| O-5 | `UNREACHABLE` and `REJECTED` are distinct | Unreachable means fall back and queue; rejected means the data is wrong and retrying loops |
| O-6 | An unknown status is rejected | Coercion would defeat BR-03 |

### Ubiquitous Language

- **Cache**: a local non-authoritative copy of MES data.
- **Refresh**: replacing the cache from the MES.
- **Stale**: cached data whose age the operator should see.
