# Data Stack

> **Status**: Approved 2026-12-18
> **Depends on**: `tech-stack.md`

## Overview

A single local SQLite database holds every WeighingMS-mastered entity, accessed through a raw-SQL client with no ORM. The shape of this decision is dictated by two brief constraints that pull in the same direction: quantities must never pass through floating point (NFR-16), and a confirmed weighing must survive immediate power loss (NFR-05).

## Database

**SQLite**, via `better-sqlite3`, as a single file on the station.

### Why

- **NFR-03 / A-03 — offline operation.** The station must weigh a complete batch with the network disconnected and synchronise afterwards (AC-09). A networked database server is itself a network dependency, so the authoritative store has to be local. This is the deciding constraint; everything else is secondary.
- **NFR-05 — durability through power loss.** SQLite in WAL mode with `synchronous = FULL` commits a confirmed weighing to disk before acknowledging. A confirmed `WEIGHING_RECORD` is therefore never lost to a dyehouse power cut.
- **NFR-06 — resumable sessions.** An interrupted session must resume at the component that was in progress. Session and record state persisted locally makes this a query, not a reconstruction.
- **Operational fit.** C-04 places the station in a dust-and-humidity environment with no assumption of a local DBA. A zero-administration single file is the appropriate operational profile; PostgreSQL would add a service to install, tune, back up and keep running on a factory floor for no benefit at single-station scale.
- **Scale.** A-15 leaves FCI's daily volume unconfirmed, but the bound is physical: one operator weighing by hand. Even a generous estimate is thousands of records per year, orders of magnitude below SQLite's practical limits.

### Data ownership

Per brief §9.3, the database is authoritative only for WeighingMS-mastered data. OrgaTEX-sourced data is cached, never authoritative (DR-03).

| Data | Master | Local role |
|---|---|---|
| Batch header | OrgaTEX | Cache; write weighing status back (IR-06) |
| Recipe, components, tolerance rules | OrgaTEX | Read-only cache |
| Dyestuff master | OrgaTEX | Read-only cache |
| Dyestuff lot | OrgaTEX if available, else WeighingMS (A-09) | Read or master |
| Container master | WeighingMS | **Master** |
| Scale config & calibration | WeighingMS | **Master** |
| Operator | WeighingMS | **Master** |
| Weighing records, compensations, overrides, audit | WeighingMS | **Master** |
| Actual consumption | OrgaTEX | Write (IR-05) |

Cached OrgaTEX tables are clearly separated from mastered tables so the distinction is visible in the schema, not just in documentation.

### Retention and immutability

- **DR-01** — weighing records, compensations, overrides and audit events retained ≥ 5 years.
- **DR-02** — records are **immutable once confirmed**. Corrections are new records referencing the original; there is no `UPDATE` path on a confirmed `WEIGHING_RECORD`. This is enforced in the data layer, not left to caller discipline.
- **DR-03** — cached OrgaTEX master data is refreshed on schedule and on demand, and is never treated as authoritative.

## ORM / Database Client

**No ORM.** `better-sqlite3` with hand-written SQL and explicitly typed row mappers.

### Why no ORM

This is the direct consequence of **NFR-16**: *"Weight arithmetic uses fixed-point decimal; floating point is not permitted for quantities."*

Every mainstream TypeScript ORM — Prisma, Drizzle, TypeORM — maps a numeric column to a JavaScript `number`, which is an IEEE-754 double. A target of `94.0 g` with a `±0.5 g` tolerance would be compared using floating-point arithmetic, and the Step 22 boundary cases (93.5 g and 94.5 g must both confirm; 93.4 g and 94.6 g must both refuse) are exactly where that representation fails. Routing quantities through an ORM reintroduces the prohibited type at the persistence boundary, no matter how careful the application code is.

Therefore:

- All quantity columns are **`TEXT`**, holding the exact decimal string.
- Row mappers hydrate them straight into `Decimal` (decimal.js); a quantity never exists as a `number` at any point in its lifecycle.
- Comparisons use `Decimal` methods (`.lte`, `.gte`, `.cmp`) — never `<`, `>`, or `===`.

`better-sqlite3` is synchronous, which also suits the write path: a confirmation is a single short transaction, and synchronous execution removes a class of interleaving bugs around the immutability rule.

### Migrations

Plain numbered SQL files (`001-initial.sql`, `002-…`) applied in order by a small runner, with the applied version recorded in the database. A schema-generating ORM is unnecessary when there is no ORM, and explicit DDL keeps the `TEXT`-for-decimals rule visible in the schema itself.

## Transactional Rules

| Rule | Mechanism |
|---|---|
| Confirmed weighings are immutable (DR-02) | No `UPDATE` on confirmed records; corrections insert a new row referencing the original |
| Confirmation survives power loss (NFR-05) | WAL mode, `synchronous = FULL`, commit before acknowledging the operator |
| Consumption posting is idempotent (IR-08) | Posting keyed by batch so a retry after an ambiguous failure cannot double-post |
| Unsynchronised work is visible (BR-18, FR-32) | `SYNC_ENTRY` queue with `PENDING` / `SENT` / `FAILED` status and an attempt counter |

## Decision Relationships

- **SQLite was chosen because NFR-03 requires the authoritative store to be local**, and `better-sqlite3` was chosen over an ORM because NFR-16 forbids the float coercion every ORM performs. The two decisions are one decision expressed at two layers.
- **`TEXT` columns + decimal.js are a single contract.** The column type is meaningless without the mapper discipline; the mapper discipline is unenforceable if a column is `REAL`. Both halves are mandatory.
- **The `SYNC_ENTRY` table exists because offline operation is in scope** (approved decision). If FCI later confirms the station should halt during an outage (A-03 wrong), this table and the sync subsystem are removed and nothing else changes.
- **Cached-vs-mastered separation in the schema** is what makes DR-03 checkable and keeps WeighingMS from becoming a second source of truth (C-01).
