# WeighingMS Bolt Plan

> **Bolt Plan approved at Checkpoint 4 — 2026-12-21T16:33:06Z** (`APPROVE BOLT PLAN`).
> **Inception is complete.** The 45 bolts, their sequence, types and dependencies are the agreed basis for
> Construction. Bolts may still be **replanned during Construction** as implementation reveals what planning
> could not — that is expected and permitted, but each replan is logged in the unit's `construction-log.md`
> rather than edited in silently.

Created at Workbook Step 12 from the 62 stories approved at Step 11, grouped into **45 executable bolts**.
The numeric prefix of every bolt id **is its execution order** — bolt `001` first, bolt `045` last.

| Metric | Value |
|---|---|
| Bolts | **45** |
| DDD Construction Bolts | 29 |
| Simple Construction Bolts | 16 |
| Stories covered | **62 of 62** — each assigned to exactly one bolt |
| ADRs expected | 9 |
| Blocked on a human decision | 3 |

**Validated mechanically**: no story is assigned twice, no story is unassigned, and no bolt depends on a
bolt with a higher sequence number — so the plan contains no cycles and executes strictly top to bottom.

---

## Bolt type by unit

Bolt type follows each unit's `default_bolt_type`, set by project type `full-stack-web` in `catalog.yaml`:
domain-heavy backend units take **DDD** bolts (Model → Design → ADR → Implement → Test), while the dummy
integrations, the scanner adapter, ticketing and the frontend take **Simple** bolts (Plan → Implement →
Test). `005-scanner-integration` and `011-ticketing-and-printing` are Simple because they are thin adapters
over an external contract with little domain of their own.

---

## The 45 bolts

| # | Bolt | Unit | Type | Stories | Requires | Status |
|---|---|---|---|---|---|---|
| 1 | `001-001-weighing-kernel` | `001` | DDD | 2 | — | planned |
| 2 | `002-001-weighing-kernel` | `001` | DDD | 1 | 001 | planned |
| 3 | `003-001-weighing-kernel` | `001` | DDD | 2 | 002 | planned |
| 4 | `004-002-dummy-integrations` | `002` | Simple | 1 | — | planned |
| 5 | `005-002-dummy-integrations` | `002` | Simple | 1 | — | planned |
| 6 | `006-002-dummy-integrations` | `002` | Simple | 2 | — | planned |
| 7 | `007-002-dummy-integrations` | `002` | Simple | 1 | 004, 005, 006 | planned |
| 8 | `008-010-audit-and-traceability` | `010` | DDD | 1 | — | planned |
| 9 | `009-003-orgatex-integration` | `003` | DDD | 1 | 004, 001 | planned |
| 10 | `010-003-orgatex-integration` | `003` | DDD | 1 | 009 | planned |
| 11 | `011-003-orgatex-integration` | `003` | DDD | 1 | 009 | planned |
| 12 | `012-003-orgatex-integration` | `003` | DDD | 2 | 011, 007 | planned |
| 13 | `013-004-scale-integration` | `004` | DDD | 1 | 005 | planned |
| 14 | `014-004-scale-integration` | `004` | DDD | 1 | 013 | planned |
| 15 | `015-004-scale-integration` | `004` | DDD | 2 | 013, 003, 007 | planned |
| 16 | `016-004-scale-integration` | `004` | DDD | 1 | 013, 007 | planned |
| 17 | `017-005-scanner-integration` | `005` | Simple | 2 | 006, 010 | planned |
| 18 | `018-005-scanner-integration` | `005` | Simple | 1 | 017, 007 | 🚫 **blocked** |
| 19 | `019-006-operator-identity` | `006` | DDD | 1 | 017, 008 | planned |
| 20 | `020-006-operator-identity` | `006` | DDD | 1 | 019 | planned |
| 21 | `021-006-operator-identity` | `006` | DDD | 2 | 020 | planned |
| 22 | `022-007-batch-management` | `007` | DDD | 2 | 009 | planned |
| 23 | `023-007-batch-management` | `007` | DDD | 2 | 022, 017 | planned |
| 24 | `024-007-batch-management` | `007` | DDD | 1 | 023 | planned |
| 25 | `025-008-recipe-and-materials` | `008` | DDD | 1 | 010, 024 | planned |
| 26 | `026-008-recipe-and-materials` | `008` | DDD | 1 | 025, 017 | planned |
| 27 | `027-008-recipe-and-materials` | `008` | DDD | 2 | 026 | planned |
| 28 | `028-008-recipe-and-materials` | `008` | DDD | 1 | 027, 014 | planned |
| 29 | `029-009-weighing-session` | `009` | DDD | 2 | 025, 013, 003 | planned |
| 30 | `030-009-weighing-session` | `009` | DDD | 2 | 029, 002, 028, 015, 016, 008, 021 | planned |
| 31 | `031-009-weighing-session` | `009` | DDD | 2 | 030, 015 | planned |
| 32 | `032-009-weighing-session` | `009` | DDD | 1 | 030, 003 | 🚫 **blocked** |
| 33 | `033-009-weighing-session` | `009` | DDD | 1 | 032, 021 | planned |
| 34 | `034-007-batch-management` | `007` | DDD | 1 | 031, 011 | planned |
| 35 | `035-010-audit-and-traceability` | `010` | DDD | 2 | 008, 030, 021 | planned |
| 36 | `036-011-ticketing-and-printing` | `011` | Simple | 1 | 034, 035 | planned |
| 37 | `037-011-ticketing-and-printing` | `011` | Simple | 1 | 036 | planned |
| 38 | `038-011-ticketing-and-printing` | `011` | Simple | 2 | 037, 006, 007 | planned |
| 39 | `039-012-station-ui` | `012` | Simple | 2 | 024, 020, 012, 016, 018, 038 | planned |
| 40 | `040-012-station-ui` | `012` | Simple | 1 | 039, 019, 018 | 🚫 **blocked** |
| 41 | `041-012-station-ui` | `012` | Simple | 1 | 039, 023 | planned |
| 42 | `042-012-station-ui` | `012` | Simple | 1 | 041, 025, 031 | planned |
| 43 | `043-012-station-ui` | `012` | Simple | 2 | 042, 013, 029, 030 | planned |
| 44 | `044-012-station-ui` | `012` | Simple | 1 | 043, 034, 038 | planned |
| 45 | `045-012-station-ui` | `012` | Simple | 1 | 044, 021 | planned |

---

## Execution waves

### Wave 1 — Foundations

No dependencies. The kernel is proven against the Step 22 boundary cases before any consumer exists; the dummies must exist before any adapter can be built (Rule 5); the audit trail is a dependency-free sink.

`001` · `002` · `003` · `004` · `005` · `006` · `007` · `008` — 8 bolts, 11 stories

### Wave 2 — Adapters

The four integration boundaries, largely parallelisable. Each consumes a dummy and establishes its IR-07 seam.

`009` · `010` · `011` · `012` · `013` · `014` · `015` · `016` · `017` · `018` — 10 bolts, 13 stories

### Wave 3 — Domain

Identity, batches and recipes — the units that hold rules rather than I/O.

`019` · `020` · `021` · `022` · `023` · `024` · `025` · `026` · `027` · `028` — 10 bolts, 14 stories

### Wave 4 — Orchestration

The weighing session, plus everything that needs confirmed records to exist.

`029` · `030` · `031` · `032` · `033` · `034` · `035` — 7 bolts, 11 stories

### Wave 5 — Output and terminal

Ticketing and the operator UI, built last against live endpoints.

`036` · `037` · `038` · `039` · `040` · `041` · `042` · `043` · `044` · `045` — 10 bolts, 13 stories

---

## Two bolts moved out of their unit's wave

Story-level planning exposed an ordering constraint that unit-level planning could not see. Two bolts belong
to Wave 1 and Wave 3 units but **cannot execute there**:

| Bolt | Unit's wave | Executes in | Why |
|---|---|---|---|
| `034-007-batch-management` | 3 | **4** | Batch completion computes its summary from confirmed records, which do not exist until bolt 030 |
| `035-010-audit-and-traceability` | 1 | **4** | The traceability set assembles confirmed records; only the *append* half of unit 010 (bolt 008) is genuinely dependency-free |

Worth stating rather than quietly reordering: the unit dependency graph in `units.md` stays correct at unit
granularity, and this is a refinement at story granularity, not a contradiction of it.

---

## Blocked bolts

Three bolts carry an unresolved decision. Each is marked `status: blocked` with `blocks: true`, so the
Construction Agent will not offer it as the next executable bolt.

### `018-005-scanner-integration` — scanner-failure degradation **(needed before Wave 2 completes)**

System Context §7 grades scanner failure as *soft* — fall back to touch. But D-05 makes login badge-scan plus
PIN, so a dead scanner **locks out every operator**: a soft failure in one place and a total failure in
another. Two coherent resolutions:

1. **Manual credential entry fallback** *(recommended)* — operator id typed, PIN still required. Keeps NFR-12
   intact; costs a keypad UI, which is needed for PIN entry anyway.
2. **Scanner is login-critical** — accept that a dead scanner stops the station. Cheaper to build, worse on
   the floor, and arguably fails NFR-05.

Also blocks `040-012-station-ui`, because the login screen needs to know whether it has a manual-entry path.

### `032-009-weighing-session` — over-dose response (Workbook Step 24)

Two questions. **Surplus arithmetic**: `actual − target` (prototype line 771) versus `actual − (target + tol)`
(brief §16) — **2.4 g versus 1.9 g** for Yellow RGB at 96.4 g. **Compensation (A-08)**: whether the station
should suggest rescaled quantities at all. The prototype's compensation table fits a flat +2.6% rescale, but
that shape is *inferred from two literals in static markup that never recalculates*. Rescaling a recipe to
match an overshoot changes the shade, so this is a process decision for FCI, not an implementation detail.

FR-22 was left deliberately unspecified at Checkpoint 2 for exactly this reason.

### `040-012-station-ui` — login screen

Blocked transitively by bolt 018. Everything else about the screen is specified.

---

## A fourth open item that does *not* block

The **ticket barcode payload** is undecided — the prototype's barcode encodes nothing, being 52 bars from a
linear-congruential generator. Bolt 037 makes the payload a configured expression, so answering the question
later is a config change. That is also exactly what NFR-14 requires, so the mitigation costs nothing.

---

## Workbook step coverage

The Construction steps map onto bolts as follows, so the plan can be executed by following the workbook:

| Workbook step | Bolts |
|---|---|
| 16–18 — Dummy APIs | `004` `005` `006` `007` |
| 19 — Batch screen | `022` `023` `024` `041` |
| 20 — Weigh screen | `029` `043` |
| 21 — Scale switching | `015` `042` |
| 22 — Tolerance behaviour | `002` `043` |
| 23 — Five-component run | `031` |
| 24 — Overshoot | `003` `032` 🚫 |
| 25 — Confirmation | `030` `044` |
| 26 — OrgaTEX write-back | `011` `012` `034` |
| 27 — Ticket and printing | `036` `037` `038` `044` |
| 28 — UI validation | `039`–`045` |
| 29 — End-to-end tests | all |
| 30 — Failure behaviour | `012` `016` `018` 🚫 `038` |

---

## Cross-cutting success criteria

Every bolt carries these, because each is a property no single bolt can establish alone:

- No floating-point arithmetic on any quantity (**NFR-16**)
- No credential material in any log, event or export
- No weight samples in any log — at 10 Hz they would bury everything else
- No scenario data hard-coded in a UI component (**Rule 5**)
- No business rule reachable in client code (**boundary B5**)

