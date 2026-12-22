# Bolt List — WeighingMS

Generated at Workbook Step 13 from the 45 approved bolt files. Status and executability are **computed from
the dependency graph**, not copied from the plan — so this list stays truthful as Construction progresses.

**Status at 2026-12-21T16:33:06Z — Construction not yet started.**

| State | Count |
|---|---|
| ✅ complete | 0 |
| ▶️ **executable now** | **5** |
| ⏸️ waiting on a dependency | 37 |
| 🚫 blocked on a human decision | 3 |
| **Total** | **45** |

---

## Next executable bolt

```
001-001-weighing-kernel
```

Unit `001-weighing-kernel` · DDD Construction Bolt · Wave 1 · 2 stories · no dependencies

Start it with:

```bash
/specsmd-construction-agent --unit="001-weighing-kernel" --bolt-id="001-001-weighing-kernel"
```

Five bolts are executable immediately, but this one is first by sequence and by consequence: it establishes
the `Quantity` type that the other 44 inherit. **NFR-16 forbids floating point for quantities**, and a wrong
representation here is the one mistake that cannot be fixed cheaply later.

---

## Executable now

All five have no dependencies at all, so they can proceed in any order — or in parallel.

| Bolt | Unit | Type | Stories | What it delivers |
|---|---|---|---|---|
| **`001-001-weighing-kernel`** | `001-weighing-kernel` | DDD | 2 | Establish the `Quantity` value type that every weight in the product passes through, with per-unit precision and exact conversion. |
| **`004-002-dummy-integrations`** | `002-dummy-integrations` | Simple | 1 | Build the Dummy OrgaTEX service: batch queue, recipes, material masters, and an idempotent consumption endpoint. |
| **`005-002-dummy-integrations`** | `002-dummy-integrations` | Simple | 1 | Build the Dummy Scale: a believable pour ramp at ≥10 Hz with stability reporting and tare/zero commands. |
| **`006-002-dummy-integrations`** | `002-dummy-integrations` | Simple | 2 | Build the Dummy Scanner and Dummy Printer. |
| **`008-010-audit-and-traceability`** | `010-audit-and-traceability` | DDD | 1 | Build the append-only audit trail with a closed event-type enumeration. |

---

## All 45 bolts

`▶️` executable · `⏸️` waiting on a dependency · `🚫` blocked on a decision

| # | Bolt | Unit | Type | Deps | State | Description |
|---|---|---|---|---|---|---|
| 1 | `001-001-weighing-kernel` | `001` | DDD | — | ▶️ | Establish the `Quantity` value type that every weight in the product passes through, with per-unit precision and exact conversion. |
| 2 | `002-001-weighing-kernel` | `001` | DDD | 001 | ⏸️ | Implement the four-zone tolerance evaluation that decides whether a reading is acceptable. |
| 3 | `003-001-weighing-kernel` | `001` | DDD | 002 | ⏸️ | Complete the kernel with scale selection (D-04, smallest scale that fits) and the remaining/surplus arithmetic. |
| 4 | `004-002-dummy-integrations` | `002` | Simple | — | ▶️ | Build the Dummy OrgaTEX service: batch queue, recipes, material masters, and an idempotent consumption endpoint. |
| 5 | `005-002-dummy-integrations` | `002` | Simple | — | ▶️ | Build the Dummy Scale: a believable pour ramp at ≥10 Hz with stability reporting and tare/zero commands. |
| 6 | `006-002-dummy-integrations` | `002` | Simple | — | ▶️ | Build the Dummy Scanner and Dummy Printer. |
| 7 | `007-002-dummy-integrations` | `002` | Simple | 004, 005, 006 | ⏸️ | Assemble the B-24187 seed scenario and the per-device fault switches. |
| 8 | `008-010-audit-and-traceability` | `010` | DDD | — | ▶️ | Build the append-only audit trail with a closed event-type enumeration. |
| 9 | `009-003-orgatex-integration` | `003` | DDD | 004, 001 | ⏸️ | Build the OrgaTEX adapter port and the read path for the batch queue. |
| 10 | `010-003-orgatex-integration` | `003` | DDD | 009 | ⏸️ | Fetch recipes and material masters with full decimal fidelity. |
| 11 | `011-003-orgatex-integration` | `003` | DDD | 009 | ⏸️ | Build the idempotent consumption write-back — the only write the station ever makes to OrgaTEX. |
| 12 | `012-003-orgatex-integration` | `003` | DDD | 011, 007 | ⏸️ | Make offline weighing real: a durable `SYNC_ENTRY` queue with ordered retry, plus link health and cache age. |
| 13 | `013-004-scale-integration` | `004` | DDD | 005 | ⏸️ | Build the scale device session and the live weight stream end to end. |
| 14 | `014-004-scale-integration` | `004` | DDD | 013 | ⏸️ | Implement tare, re-tare and zero, recording both master and measured tare. |
| 15 | `015-004-scale-integration` | `004` | DDD | 013, 003, 007 | ⏸️ | Add calibration gating and the scale capability registry that routes each component to its instrument. |
| 16 | `016-004-scale-integration` | `004` | DDD | 013, 007 | ⏸️ | Handle scale unavailability without ever showing a stale weight as live. |
| 17 | `017-005-scanner-integration` | `005` | Simple | 006, 010 | ⏸️ | Build the scanner adapter: typed scan intake and configurable classification. |
| 18 | `018-005-scanner-integration` | `005` | Simple | 017, 007 | 🚫 | Implement the agreed scanner-failure degradation policy. |
| 19 | `019-006-operator-identity` | `006` | DDD | 017, 008 | ⏸️ | Build operator login: badge scan plus PIN, verified locally. |
| 20 | `020-006-operator-identity` | `006` | DDD | 019 | ⏸️ | Persist sessions so an interrupted batch can resume, and end them when they should end. |
| 21 | `021-006-operator-identity` | `006` | DDD | 020 | ⏸️ | Build supervisor step-up and the single authorisation decision function. |
| 22 | `022-007-batch-management` | `007` | DDD | 009 | ⏸️ | Model the batch aggregate and implement the queue projection with server-side eligibility. |
| 23 | `023-007-batch-management` | `007` | DDD | 022, 017 | ⏸️ | Implement batch selection by scan and by touch, converging on one operation. |
| 24 | `024-007-batch-management` | `007` | DDD | 023 | ⏸️ | Persist and project the active batch context shown in the shell. |
| 25 | `025-008-recipe-and-materials` | `008` | DDD | 010, 024 | ⏸️ | Model recipe and component, and load the component list in MES sequence with exact precision. |
| 26 | `026-008-recipe-and-materials` | `008` | DDD | 025, 017 | ⏸️ | Gate weighing behind dyestuff identity verification. |
| 27 | `027-008-recipe-and-materials` | `008` | DDD | 026 | ⏸️ | Capture the dyestuff lot and identify the container. |
| 28 | `028-008-recipe-and-materials` | `008` | DDD | 027, 014 | ⏸️ | Apply container tare so the readout shows net weight. |
| 29 | `029-009-weighing-session` | `009` | DDD | 025, 013, 003 | ⏸️ | Model the weighing session aggregate and project the target and still-to-weigh cells. |
| 30 | `030-009-weighing-session` | `009` | DDD | 029, 002, 028, 015, 016, 008, 021 | ⏸️ | **The product's core bolt**: server-side confirmation gating and the durable immutable record. |
| 31 | `031-009-weighing-session` | `009` | DDD | 030, 015 | ⏸️ | Implement progression through components and quitting an active one. |
| 32 | `032-009-weighing-session` | `009` | DDD | 030, 003 | 🚫 | Implement the over-dose state and the defined response to it. |
| 33 | `033-009-weighing-session` | `009` | DDD | 032, 021 | ⏸️ | Implement supervisor override of a tolerance failure. |
| 34 | `034-007-batch-management` | `007` | DDD | 031, 011 | ⏸️ | Close the batch: completion transition, computed summary, and write-back trigger. |
| 35 | `035-010-audit-and-traceability` | `010` | DDD | 008, 030, 021 | ⏸️ | Assemble and export the traceability set — the artifact the station exists to produce. |
| 36 | `036-011-ticketing-and-printing` | `011` | Simple | 034, 035 | ⏸️ | Assemble ticket content from confirmed records. |
| 37 | `037-011-ticketing-and-printing` | `011` | Simple | 036 | ⏸️ | Make ticket layout configuration rather than code. |
| 38 | `038-011-ticketing-and-printing` | `011` | Simple | 037, 006, 007 | ⏸️ | Dispatch tickets and keep them reprintable when the printer is down. |
| 39 | `039-012-station-ui` | `012` | Simple | 024, 020, 012, 016, 018, 038 | ⏸️ | Build the persistent shell and the status strip. |
| 40 | `040-012-station-ui` | `012` | Simple | 039, 019, 018 | 🚫 | Build the login screen. |
| 41 | `041-012-station-ui` | `012` | Simple | 039, 023 | ⏸️ | Build view 1 — the batch queue and selection. |
| 42 | `042-012-station-ui` | `012` | Simple | 041, 025, 031 | ⏸️ | Build the component rail with per-component state. |
| 43 | `043-012-station-ui` | `012` | Simple | 042, 013, 029, 030 | ⏸️ | Build view 2's readout and the progress bar with its tolerance band. |
| 44 | `044-012-station-ui` | `012` | Simple | 043, 034, 038 | ⏸️ | Build view 3 — completion summary, ticket preview, print and next batch. |
| 45 | `045-012-station-ui` | `012` | Simple | 044, 021 | ⏸️ | Wire function keys F1–F4 and audit every touch target. |

---

## Blocked bolts

These three are **not** offered as next-executable. Each needs a human decision, not more code.

| Bolt | Decision | Needed by |
|---|---|---|
| `018-005-scanner-integration` | Scanner-failure degradation vs badge-only login — a dead scanner locks out every operator. Recommendation: manual credential entry, PIN retained | Before Wave 2 completes |
| `032-009-weighing-session` | Surplus arithmetic (`actual − target` vs `actual − (target + tol)`) and whether to suggest A-08 compensation at all | Workbook Step 24 |
| `040-012-station-ui` | Blocked transitively by `018` — the login screen needs to know whether it has a manual-entry path | Wave 5 |

Bolt `018` is the one worth settling soon: Wave 2 reaches it early, and leaving it until it blocks means
stopping mid-wave.

---

## How to regenerate this list

Executability is derived, so re-deriving it is cheap and is preferable to editing it by hand:

- a bolt is **executable** when its `status` is `planned` and every id in `requires_bolts` has `status: complete`
- a bolt is **blocked** when its `status` is `blocked` — the Construction Agent must skip it
- the **next executable bolt** is the lowest-numbered executable one

