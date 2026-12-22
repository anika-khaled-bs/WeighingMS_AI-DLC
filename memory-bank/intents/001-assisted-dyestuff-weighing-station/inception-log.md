---
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T06:28:18Z
completed: 2026-12-21T16:33:06Z
status: complete
---

# Inception Log: 001-assisted-dyestuff-weighing-station

## Overview

**Intent**: Assisted dyestuff weighing station placing a guided, instrumented weighing step between the OrgaTEX MES and the operator who dispenses powder dyestuffs against a dye recipe. Closes the traceability gap between recipe issue and actual consumption.
**Type**: green-field
**Intent Type**: New Feature
**Created**: 2026-12-21

## Artifacts Created

| Artifact | Status | File |
|----------|--------|------|
| **Intent** | ✅ **approved** (Checkpoint 1, 2026-12-21) | `requirements.md` → Intent sections |
| **Requirements** | ✅ **approved** (Checkpoint 2, 2026-12-21) | `requirements.md` |
| **UI/UX Analysis** | ✅ **accepted** — basis of the approved Units (Checkpoint 3, 2026-12-21) | `ui-analysis.md` |
| **System Context** | ✅ **approved** (Checkpoint 3, 2026-12-21) | `system-context.md` |
| **Units** | ✅ **approved** (Checkpoint 3, 2026-12-21) | `units.md` + `units/{UUU}-{unit-name}/unit-brief.md` ×12 |
| **Stories** | ✅ **approved** (Checkpoint 4, 2026-12-21) — 62 stories, all `ready` | `units/{UUU}-{unit-name}/stories/{SSS}-*.md` ×62 + `memory-bank/story-index.md` |
| **Bolt Plan** | ✅ **approved** (Checkpoint 4, 2026-12-21) — 45 bolts | `memory-bank/bolts/bolt-plan.md` + `memory-bank/bolts/{BBB}-{unit-name}/bolt.md` ×45 |

## Summary

| Metric | Count |
|--------|-------|
| Functional Requirements | **35** (FR-01…FR-35, across the 20 workbook functional areas) |
| Non-Functional Requirements | **16** (NFR-01…NFR-16, carried forward from the brief with measurable targets) |
| Units | **12** (11 backend + 1 frontend) |
| Stories | **62** (59 Must, 3 Should) across the 12 units |
| Bolts Planned | **45** (30 DDD, 15 Simple) — 62/62 stories assigned, 3 blocked on open decisions |

## Units Breakdown

Numeric prefix is also the build order. FRs assigned to the unit owning the **rule**, not the screen.

| Unit | Type | FRs | Bolt type | Wave | Complexity |
|------|------|-----|-----------|------|------------|
| `001-weighing-kernel` | backend (library) | FR-12, 13, 18 | DDD | 1 | S |
| `002-dummy-integrations` | backend | **none** — Rule 5 / Steps 16–18 | Simple | 1 | M |
| `003-orgatex-integration` | backend | FR-26, 31 | DDD | 2 | L |
| `004-scale-integration` | backend | FR-11, 14, 15, 30 | DDD | 2 | L |
| `005-scanner-integration` | backend | FR-33 | Simple | 2 | S |
| `006-operator-identity` | backend | FR-28 | DDD | 3 | M |
| `007-batch-management` | backend | FR-01, 02, 03, 04, 25 | DDD | 3 | M |
| `008-recipe-and-materials` | backend | FR-05, 07, 08, 09, 10 | DDD | 3 | M |
| `009-weighing-session` | backend | FR-16, 17, 20, 21, 22, 23, 24 | DDD | 4 | XL |
| `010-audit-and-traceability` | backend | FR-29 | DDD | 1 | S |
| `011-ticketing-and-printing` | backend | FR-27, 32 | Simple | 5 | S |
| `012-station-ui` | **frontend** | FR-06, 19, 34, 35 | Simple | 5 | L |

**FR coverage: 35 of 35**, each assigned to exactly one owning unit, with contributing units named in
`units.md`. **62 stories** created at Step 11 — see `memory-bank/story-index.md`.

## Decision Log

| Date | Decision | Rationale | Approved |
|------|----------|-----------|----------|
| 2026-12-18 | Tech stack: TypeScript / Node 24, Fastify + SSE, React + Vite, SQLite (`better-sqlite3`, no ORM), decimal.js, pnpm workspaces, Vitest + Playwright | Every element traces to a brief constraint: NFR-16 forbids floating point for quantities (hence decimal.js, `TEXT` columns, no ORM); NFR-01 + IR-10 impose a 200 ms / 10 Hz budget (hence SSE); NFR-03 requires offline operation (hence local SQLite) | Yes |
| 2026-12-18 | Skip `system-architecture`, `ux-guide`, `api-conventions` standards | Facilitation guides absent from specs.md v0.1.74 install; all three are `optional: true` in `catalog.yaml`. Skipped per the skill's own error handling rather than improvised. API conventions to be pinned during the Dummy API bolt | Yes |
| 2026-12-18 | D-01 — Reuse the prototype's CSS and design tokens verbatim; rewrite its JavaScript logic from approved requirements | Token reuse makes the Step 28 UI/UX comparison meaningful; Workbook Step 20 forbids copying the original logic | Yes |
| 2026-12-18 | D-02 — Offline operation and deferred synchronisation **in scope** | Brief ranks BR-16–18 / FR-30–33 as *Must*; assumption A-03 taken as holding | Yes |
| 2026-12-18 | D-03 — Real login: local, session-based authentication with supervisor step-up for privileged actions | NFR-03 / A-03 require a full batch to be weighable offline (AC-09), which rules out any cloud identity provider | Yes |
| 2026-12-18 | Defer the credential *mechanism* (badge / PIN / password) to Requirements | A-09 is unconfirmed (brief Q28/Q37) and the choice affects scanner integration and UI. It is a requirement decision, not a stack decision — recorded as open rather than silently assumed | Yes |
| 2026-12-21 | Intent framing: WeighingMS **does not replace OrgaTEX** — OrgaTEX remains the upstream/downstream production system and sole owner of recipes and scheduling; WeighingMS writes back to the batch only | Brief C-01 forbids a second source of truth; C-02 forbids modifying OrgaTEX; §9.2 states `BATCH` is the only entity WeighingMS writes to | Yes |
| 2026-12-21 | Dummy APIs (OrgaTEX, scale, scanner, printer) are **in-scope product components**, not test fixtures | Workbook Rule 5 — scenario data must not be embedded in UI components; the UI consumes them over HTTP as it would the real systems | Yes |
| 2026-12-21 | A-08 (surplus compensation) is **not** carried as an assumption | The brief flags it as *"the most likely misunderstanding in the document."* Deferred to an explicit human decision at Workbook Step 24 with options and impact presented | Yes |
| 2026-12-21 | **CHECKPOINT 1 PASSED — Intent approved** (`APPROVE INTENT`, 2026-12-21T06:40:45Z) | Human validation of business problem, primary user, desired outcome, scope, UI/UX as source, dummy integrations, and identified unknowns. OrgaTEX boundary framing confirmed correct; A-08 deferral confirmed; FR/NFR sequencing confirmed | **Yes** |
| 2026-12-21 | D-04 — Scale selection rule: **smallest scale whose capacity covers the target** | A-06 gave no threshold. Smallest-fit maximises resolution at the tolerance band, which is what BR-07 depends on; a 94.0 g ±0.5 g component on a 32 kg floor scale would be unmeasurable | Yes |
| 2026-12-21 | D-05 — Operator credential = **badge scan + PIN**, same mechanism for supervisor step-up | Resolves A-09 (brief Q28/Q37). Uses the existing `OPERATOR.badge_id`; gloved-hands compatible (NFR-07); exercises the scanner integration; a badge alone is a bearer token and cannot satisfy NFR-12 for override | Yes |
| 2026-12-21 | D-06 — Selectable batch statuses = **`RELEASED` + `WEIGHING`** | BR-03/FR-03 permit only released batches; `WEIGHING` added so NFR-06 (resume an interrupted session) is satisfiable. The prototype allows selecting `QUEUED` batches — that behaviour is **rejected** as contrary to BR-03 | Yes |
| 2026-12-21 | D-07 — FRs assigned to the unit owning the **rule**, not to the frontend unit merely because they are user-facing | The `units` skill says the frontend unit takes *"all user-facing FRs"*. In a weighing terminal almost every FR is user-facing, so applying that literally would move the queue, live weight, tolerance band and confirmation into the UI and leave the backend hollow — and would fail the Checkpoint 3 question *"Is the Weighing Station treated as more than a screen?"*. `012-station-ui` therefore takes only FR-06, FR-19, FR-34, FR-35; contributing units are named per requirement | Yes |
| 2026-12-21 | D-08 — the four dummy integrations are **one unit with four bolts**, not four units | They share one seed data set, one scenario-control surface and one deployment as a training harness. Kept free of a dependency on `001-weighing-kernel` so a kernel bug cannot be masked by a dummy sharing its arithmetic | Yes |
| 2026-12-21 | Prototype content classified into three layers — **BEHAVIOUR** (executes), **MARKUP** (drawn, no code), **HARNESS** (demo scaffolding, out of scope) | Several of the most authoritative-looking elements — batch queue rows, surplus compensation table, ticket, function keys, Print/Next-batch buttons — have no code behind them. Without the distinction, invented numbers would be inherited as agreed rules, violating Lab Rule 2 | Yes |
| 2026-12-21 | **CHECKPOINT 2 PASSED — Requirements approved** (`APPROVE REQUIREMENTS`, 2026-12-21T07:48:30Z) | Human validation of FR-01…FR-35 and NFR-01…NFR-16, including the five flagged items (tolerance band inclusive at both ends plus the prototype's undocumented `near` zone; FR-22 overshoot deliberately unspecified; tare taken from the brief against the prototype; per-component `max` is a display axis not scale capacity; tolerance is data, not a derived 0.5% formula) and the two honest gaps (FR-23 override and FR-14 calibration have no prototype reference behaviour) | **Yes** |
| 2026-12-21 | **CHECKPOINT 3 PASSED — Units approved** (`APPROVE UNITS`, 2026-12-21T09:45:39Z) | Human validation of the 12-unit decomposition, the System Context it rests on, the 35/35 requirement mapping with owning and contributing units, the dependency graph (no cycles) and the five-wave execution order. Confirms the five checkpoint questions: every requirement belongs to a unit; units are capability-oriented not screen-oriented; dependencies are understandable; the Weighing Station is treated as more than a screen (`009-weighing-session` is XL and owns the rules, `012-station-ui` owns only 4 FRs per D-07); and the four integrations are separated behind their own adapter units with the dummies isolated in `002` | **Yes** |
| 2026-12-21 | D-09 — stories assign **NFR-04, NFR-10 and NFR-15 to no story** | They are not implementable or testable in Construction: NFR-04 is uptime (an Operations property), NFR-10 is IP54 hardware procurement, NFR-15 has **unknown figures (A-15)**. Writing acceptance criteria against an unknown volume would be inventing a requirement, contrary to Lab Rule 2. NFR-10's real consequences — gloved targets and 1.5 m legibility — *are* storied, via NFR-07 and NFR-08 | Yes |
| 2026-12-21 | NFR-02 (≤3 s batch selection) was **missing from the first story draft** and added after a mechanical coverage check | Found by scripting the FR/NFR sweep rather than reviewing by eye. Recorded because it shows the sweep earns its keep — a reviewer reading 62 files would plausibly have missed it | Yes |
| 2026-12-21 | D-10 — bolts `034-007-batch-management` and `035-010-audit-and-traceability` **execute outside their unit's wave** | Story-level planning exposed an ordering constraint unit-level planning could not see: batch completion and traceability assembly both consume confirmed `WEIGHING_RECORD`s, which do not exist until bolt `030`. Only the *append* half of unit 010 is genuinely dependency-free. Recorded rather than quietly reordered — the unit graph in `units.md` stays correct at unit granularity; this refines it at story granularity | Yes |
| 2026-12-21 | D-11 — three bolts ship as `status: blocked` rather than being built on an assumed answer | `018` (scanner degradation), `032` (surplus + A-08) and `040` (login screen, transitively). Marking them blocked makes the Construction Agent skip them as next-executable, enforcing Lab Rule 2 mechanically instead of relying on the implementer remembering | Yes |
| 2026-12-22 | **D-12 — scanner-failure degradation: manual operator-id entry with the PIN still required, permitted ONLY while the scanner is actually unavailable** | Resolves the open item carried since Checkpoint 3. System Context §7 graded scanner failure as soft (fall back to touch) while D-05 made login badge-scan + PIN, so a dead scanner locked out every operator — soft in one place, total in another, and a cheap consumable halting production fails NFR-05. The concession is real and bounded: a typed operator id is an identifier rather than a secret, so the manual path is **one factor, not two**. Gated on actual unavailability (otherwise it becomes the default and badges become decorative), throttled at 3 attempts instead of 5, and audited as `degraded: true` so a batch's evidentiary weight is visible. See **ADR-8** | **Yes** |
| 2026-12-22 | **D-13 — surplus is measured above the TOLERANCE MAXIMUM, not above target** (`actual − (target + tolerance)`) | Resolves half of the Workbook Step 24 open item. The prototype computes `actual − target` (line 771); brief §16 says above the tolerance maximum. At 96.4 g against 94.0 ± 0.5 these give 2.4 g and **1.9 g**. The decisive case is a reading *inside* tolerance but above target: at 94.4 g the prototype's reading reports a 0.4 g surplus on a weighing the station has just **accepted**, which is noise on the operator's screen. The prototype's surplus panel is static markup that never recalculates, so there is no evidence its form was intentional; and brief-over-prototype precedence was already set at Checkpoint 2 for tare. Both conventions remain implemented and tested, so reversal is one constant. See `docs/evidence/STEP-24-overshoot-decision.md` | **Yes** |
| 2026-12-22 | **A-08 compensation remains OPEN — the station suggests nothing** | The other half of Step 24, deliberately **not** decided. The prototype's compensation table fits a flat +2.6% rescale, but that shape is inferred from two literals in markup that never recalculates — two points fit infinitely many rules. More importantly it is not a software decision: rescaling remaining components changes the ratio of the recipe and therefore **changes the shade**, which is a colourist's call. The brief flags A-08 as *"the most likely misunderstanding in the document."* Current behaviour: report the surplus, refuse confirmation, suggest nothing | **Open — FCI** |
| 2026-12-21 | **CHECKPOINT 4 PASSED — Bolt Plan approved, INCEPTION COMPLETE** (`APPROVE BOLT PLAN`, 2026-12-21T16:33:06Z) | Human validation of the 45-bolt plan: every bolt carries an id, unit, stories, dependencies, type, expected outcome and test expectations as Step 12 requires; all 62 stories are assigned to exactly one bolt; bolt types follow each unit's `default_bolt_type` (30 DDD for domain-heavy backend work, 15 Simple for dummies, scanner, ticketing and UI); and the sequence is mechanically verified to contain no cycles and no forward dependencies, so it executes strictly top to bottom and can produce the complete working application. Also approves the 62 stories, promoted `draft` → `ready` | **Yes** |

## Scope Changes

| Date | Change | Reason | Impact |
|------|--------|--------|--------|
| 2026-12-18 | Added offline operation + deferred sync to scope | D-02 approved; brief *Must* priority | +`SYNC_ENTRY` persistence, +sync subsystem; likely +1 unit |
| 2026-12-18 | Added real authentication to scope | D-03 approved | +auth feature, +operator/supervisor model; likely +1 unit |

## Ready for Construction

**Checklist**:

- [x] All requirements documented — **FR-01…FR-35, NFR-01…NFR-16, approved at Checkpoint 2**
- [x] System context defined — **actors, substitutes, flows, ownership, integration and failure boundaries**
- [x] Units decomposed — **12 units, all 35 FRs assigned, no dependency cycles** *(pending Checkpoint 3)*
- [ ] Stories created for all units
- [ ] Bolts planned
- [ ] Human review complete — *Checkpoints 1 and 2 passed; Checkpoints 3 and 4 outstanding*

## Known Gaps

| Gap | Resolve at |
|---|---|
| ~~Prototype's embedded JavaScript business rules not yet extracted~~ | ✅ **Extracted — `ui-analysis.md`, BR-P1…BR-P10** |
| **Surplus arithmetic conflict**: prototype computes `actual − target` (line 771); brief §16 says `actual − (target + tol)` | **Step 24**, with A-08 |
| FR-02/FR-03 batch selection has no reference behaviour — queue rows are unwired markup | Specify from requirements; Step 20 build |
| F-key / keyboard handling has no reference behaviour — labels only, no `keydown` listener | Specify from requirements; Step 20 build |
| *Quit* semantics undefined — bound to the same `reset()` as *Re-tare* | Specify from requirements |
| **Scanner failure vs badge login** — if scanner failure degrades to manual batch selection but login requires a badge scan (D-05), a dead scanner locks out every operator. Needs a manual badge fallback, or scanner failure reclassified as a hard stop | **Checkpoint 3** |
| Ticket barcode payload undecided — prototype's barcode encodes nothing (LCG-generated bars) | Step 18 / Step 24 |
| Partially dispensed component silently discarded on component switch | Specify from requirements |
| Surplus/overshoot business rule undecided (A-08) | Workbook Step 24 |
| ~~Operator credential mechanism undecided (A-09)~~ | ✅ **Resolved — D-05, badge + PIN** |
| ~~Scale-selection threshold unknown (A-06)~~ | ✅ **Resolved — D-04, smallest scale that fits** |
| Prototype's `near` zone (`actual ≥ target × 0.9`) has no business-rule source | Step 8 extraction — carried as presentation-only, no gating effect |

## Next Steps

1. ~~**Checkpoint 1** — human validation of the Intent~~ ✅ **APPROVED 2026-12-21T06:40:45Z**
2. ~~elaborate Requirements (`requirements` skill, Workbook Step 7)~~ ✅ **APPROVED 2026-12-21T07:48:30Z — Checkpoint 2**
3. ~~UI/UX analysis (Workbook Step 8)~~ ✅ **`ui-analysis.md` — 12 sections, 3 behaviour layers separated, BR-P1…BR-P10 extracted, 18 open questions**
4. ~~System Context (Workbook Step 9)~~ ✅ **`system-context.md` — 2 human actors, 1 external system, 4 devices, 4 substitutes, 10 inbound + 6 outbound flows, 6 integration boundaries, 6 failure boundaries**
5. ~~Units (Workbook Step 10)~~ ✅ **12 units, `units.md` + 12 unit briefs**
6. ~~**Checkpoint 3** — validate Units~~ ✅ **APPROVED 2026-12-21T09:45:39Z**
7. ~~Stories (Workbook Step 11)~~ ✅ **62 stories, one file each, 35/35 FR coverage, complete UI/UX mapping — `story-index.md`**
8. ~~Bolt Plan (Workbook Step 12)~~ ✅ **45 bolts (30 DDD, 15 Simple), 62/62 stories assigned, no cycles, validated mechanically — `memory-bank/bolts/bolt-plan.md`**
9. ~~**Checkpoint 4** — validate the Bolt Plan~~ ✅ **APPROVED 2026-12-21T16:33:06Z — INCEPTION COMPLETE**
10. **→ NEXT:** **Part C Construction**, Workbook Step 13 — list the bolts via the Construction Agent, then Step 14 starts the first one
11. First executable bolt is **`001-001-weighing-kernel`** — the `Quantity` type. Sequenced first because NFR-16 is inherited by every bolt after it, and getting the quantity representation wrong is the one mistake that cannot be fixed cheaply later

### Blocked before Construction reaches them

| Bolt | Decision needed | Needed by |
|------|-----------------|-----------|
| `018-005-scanner-integration` | Scanner-failure degradation vs badge-only login — a dead scanner locks out every operator. Recommendation: manual credential entry, PIN retained | **Before Wave 2 completes** |
| `032-009-weighing-session` | Surplus arithmetic (`actual − target` vs `actual − (target + tol)`) and whether to suggest A-08 compensation at all | Workbook Step 24 |
| `040-012-station-ui` | Blocked transitively by `018` — the login screen needs to know whether it has a manual-entry path | Wave 5 |

The ticket barcode payload is a fourth open item but **does not block**: bolt `037` makes it a configured
expression, which is what NFR-14 requires anyway.

## Dependencies

Five waves, derived from the unit dependency graph in `units.md`. No cycles.

| Wave | Units | Why here |
|---|---|---|
| **1** | `001-weighing-kernel` · `002-dummy-integrations` · `010-audit-and-traceability` | No dependencies. The kernel is proven against the Step 22 boundary cases before any consumer exists; the dummies must exist before any adapter can be built (Rule 5); audit is a dependency-free sink |
| **2** | `003-orgatex-integration` · `004-scale-integration` · `005-scanner-integration` | The three adapters, parallelisable. Each consumes a dummy and establishes its IR-07 boundary |
| **3** | `006-operator-identity` · `007-batch-management` · `008-recipe-and-materials` | Domain units over the adapters |
| **4** | `009-weighing-session` | Orchestrates everything above; largest unit, nothing else in flight |
| **5** | `011-ticketing-and-printing` · `012-station-ui` | Consume a completed session. UI last so it is wired to real endpoints from its first commit, never to a fixture (Rule 5) |

This satisfies the known hard dependency from the brief — all external access sits behind adapters (IR-07),
so the dummy integration layer precedes every unit that consumes it — and it matches the Workbook's own
construction order, where the Dummy APIs (Steps 16–18) land before the UI work of Step 20.
