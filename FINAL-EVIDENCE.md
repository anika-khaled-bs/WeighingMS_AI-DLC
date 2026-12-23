# FINAL-EVIDENCE.md

Workbook Step 34 — the traceability matrix for the WeighingMS Assisted Dyestuff
Weighing Station.

A ✓ in this table means **a named file exists and a named test asserts the behaviour**,
not that a box was ticked. Every `Test` cell points at a real test; every `Evidence` cell
points at a real artifact in this repository.

```
573 unit tests   (shared 134 · api 307 · dummies 85 · web 47)
 19 end-to-end   (Playwright, real stack, no mocks, no flakes)
 45 bolts        all complete, all through bolt-complete.cjs
  8 ADRs         ADR-1 … ADR-8
```

Gates verified **by exit code**, not by reading output: `lint=0 typecheck=0 unit=0`.

---

## Core capability matrix

| Requirement | UI | API | Code | Test | Evidence | Result |
|---|:--:|:--:|---|---|---|:--:|
| **Batch queue** | ✓ | ✓ | [`BatchQueue.tsx`](packages/web/src/features/BatchQueue.tsx) · `api/src/batch/` | `station.spec.ts` "screen 1" | [STEP-19-network.txt](docs/evidence/STEP-19-network.txt) — the rows provably arrived over HTTP | ✅ |
| **Batch selection** | ✓ | ✓ | `POST /api/batches/select` · `api/src/batch/` | `station.spec.ts` "screen 1"; refusal paths in `batch` unit tests | Refused rows read as refused *before* being touched | ✅ |
| **Recipe** | ✓ | ✓ | `api/src/orgatex/` · `api/src/materials/` | `recipe-sync.test.ts` | 5 components, targets and tolerances from OrgaTEX, never derived | ✅ |
| **Scale selection** | ✓ | ✓ | `api/src/scale/` `routeComponent` (D-04, smallest capacity that fits) | `station.spec.ts` "D-04 — the station SELECTS the scale" | Mutation-checked: the test fails when the registry is unwired | ✅ |
| **Live weight** | ✓ | ✓ | SSE `GET /api/weight/stream` · [`Readout.tsx`](packages/web/src/features/Readout.tsx) | `station.spec.ts` "NFR-01 render lag" | **1 ms p95** against a 100 ms budget | ✅ |
| **Tolerance** | ✓ | — | [`tolerance.ts`](packages/shared/src/tolerance.ts) — four zones, absolute (ADR-6) | `tolerance.test.ts`; E2E over/under | Band visible even at ±0.5 g on a 125 g axis | ✅ |
| **Lot tracking** | ✓ | ✓ | [`Prepare.tsx`](packages/web/src/features/Prepare.tsx) · `api/src/materials/` | `prepareComponent` in every E2E run | Lot captured per component, carried onto the ticket | ✅ |
| **Container / tare** | ✓ | ✓ | `POST /api/scales/:id/tare` · `api/src/scale/` | `failures.spec.ts` "re-tare" | Net → `0.0 g` with 1242.4 g still on the pan | ✅ |
| **Component progression** | ✓ | ✓ | `api/src/session/` — server owns the active component | `station.spec.ts` five-component run | No client-side `activeIdx`; the rail reflects server state | ✅ |
| **Overshoot** | ✓ | ✓ | [`weighing-math.ts`](packages/shared/src/weighing-math.ts) — D-13 | `failures.spec.ts` "over tolerance" | [STEP-24-overshoot-decision.md](docs/evidence/STEP-24-overshoot-decision.md) | ✅ |
| **OrgaTEX write-back** | ✓ | ✓ | `api/src/orgatex/sync-queue.ts` | `station.spec.ts` asserts at the **dummy**, not the station | 5 postings with weighed (not target) quantities | ✅ |
| **Ticket** | ✓ | ✓ | `api/src/ticketing/` · [`Completion.tsx`](packages/web/src/features/Completion.tsx) | `station.spec.ts`; `failures.spec.ts` printer fault | Ticket payload carries the computed 35.3904 kg | ✅ |

## Cross-cutting requirements

| Requirement | Code | Test | Evidence | Result |
|---|---|---|---|:--:|
| **NFR-16** fixed-point only | [`quantity.ts`](packages/shared/src/quantity.ts) (ADR-1) · [`decimal-config.ts`](packages/shared/src/internal/decimal-config.ts) (ADR-2) | 134 shared tests; a lint rule bans `Number()` | No `toNumber` exists on `Quantity`; floats are unrepresentable, not merely discouraged | ✅ |
| **NFR-01** ≤200 ms displayed lag | SSE, not polling (ADR-4) | `station.spec.ts` NFR-01 | 1 ms render p95 + 1 ms transport | ✅ |
| **NFR-03 / AC-09** offline weighing | local SQLite · `sync_queue` · local auth | `failures.spec.ts` OrgaTEX-down completion | Batch completes with MES unreachable; 5 postings queued | ✅ |
| **NFR-07** ≥15 mm touch targets | `station.css` | `station.spec.ts` NFR-07 | Measured in a real browser at a pinned `deviceScaleFactor`; zero offenders | ✅ |
| **NFR-12** no shared accounts | `api/src/identity/` (ADR-5, scrypt N=2¹⁶) | `identity.test.ts` | Every weighing attributable; timing oracle closed | ✅ |
| **DR-02** immutable records | append-only SQL triggers | `migrations` + `traceability` tests | Corrections are new records; the DB refuses `UPDATE`/`DELETE` | ✅ |
| **DR-03 / C-01** cache never authoritative | ADR-3 | `failures.spec.ts` OrgaTEX read fault | Cached queue is labelled as cached, with its age | ✅ |
| **IR-07** adapters replaceable | `api/src/adapters/` | architectural test: no `fetch(` outside `adapters/` | Enforced mechanically, not by convention | ✅ |
| **B5** no business rule in the browser | — | `web/src/rule5.test.ts` | 38 scenario values scanned; comments stripped before scanning | ✅ |
| **FR-30** dead scale | silence frame + 2 s client timeout | `station.spec.ts` FR-30 | Readout **blanks**; a stale number is the dangerous failure | ✅ |
| **FR-32** printer down | ticket queue | `failures.spec.ts` printer | Batch stays complete and posted | ✅ |
| **FR-34** peripheral status | [`StatusStrip.tsx`](packages/web/src/features/StatusStrip.tsx) | `failures.spec.ts` | Read-path and write-path health reported **separately** | ✅ |
| **D-12 / ADR-8** scanner fallback | [`Login.tsx`](packages/web/src/features/Login.tsx) | `identity` tests | Gated on real unavailability; audited `degraded: true` | ✅ |

## Deliberately not built

Not gaps — decisions. Building these would have meant inventing requirements (Rule 2).

| Not built | Why |
|---|---|
| Surplus compensation table | Assumption P-A2 / brief Q25 is unresolved and is the brief's highest-risk assumption. The prototype's table is static markup computed by nothing (Finding 10.4) |
| Calibration workflow | Finding 10.7 — FR-14 has no reference behaviour and Q-P18 is unanswered. The *blocker* is implemented and tested; the remediation workflow is not invented |
| Localisation | P-A11 / Q35. Text is externalised per NFR-11, but there is no second locale to validate against |
| Abandoning a whole batch | Story 006 states it explicitly: "not specified; not invented here" |

## Record quality

Step 31's analysis found three pieces of documentation debt. Repairing them
surfaced a fourth, larger one in the bolt records themselves.

| Item | State |
|---|---|
| `system-context.md` read `phase: inception` | **Fixed** — now `construction` / `complete` |
| `ui-analysis.md` read `status: draft` | **Fixed** — now `complete`; its 20 findings are closed in Step 28's `validation.md` |
| 11 of 12 units had no `construction-log.md` | **Fixed** — all 12 generated by [`build-construction-logs.mjs`](scripts/build-construction-logs.mjs) from the bolt records, with hand-written notes per unit |
| 44 of 45 bolts omitted the `test` stage | **Fixed** — [`repair-bolt-test-stages.mjs`](scripts/repair-bolt-test-stages.mjs) added each entry, timestamped from the tool-written `completed` and naming the artifact already on disk |
| 43 of 45 bolts had `completed` earlier than `started` | **Fixed** — [`repair-bolt-timestamps.mjs`](scripts/repair-bolt-timestamps.mjs) rebuilt them as evidenced bounds |

### Correction: the scale-selection row was wrong

This matrix originally cited the five-component run crossing both scales as
evidence for D-04. **That was not evidence of anything.** The recipe carries a
`scaleId` per component, so a station that merely rendered the MES's value passed
that assertion while selecting nothing — and `routeComponent()` was in fact never
called outside its own unit tests. `loadRegistry()` was never called either, so
the registry was permanently empty.

Found by running the application by hand, not by any test. D-04 is now wired:
the registry loads at startup and is ensured on the select path, every read of a
component's scale goes through the rule, and a disagreement with the MES is
audited as `SCALE_SELECTION_DIVERGED` rather than silently preferred.

The replacement test was **mutation-checked** — unwire the registry and it fails.
The original assertion would have passed either way, which is why it caught
nothing.

Audited clean afterwards: `parse-fail=0 backwards=0 missing-test=0
stage-outside-envelope=0 non-monotonic=0` across all 45.

### How the timestamps were rebuilt, and what they now mean

`completed` came from `bolt-complete.cjs` and the real clock — across the 45 bolts
these span `05:33:48Z` to `12:50:09Z` on 2026-12-22 and are near-monotonic in bolt
order, a genuine ~7-hour construction session. `started` and the per-stage times
were hand-written and invented; their shape gives them away, round to the minute
with zero seconds (`15:00:00Z`, `19:00:00Z`, `23:40:00Z`).

The true start times are gone. The **envelope** each bolt ran inside is not, and it
derives from machine-written values only:

- a bolt cannot have started before it was planned (`created`);
- a bolt cannot have started before its predecessor finished, since bolts ran one
  at a time — so the predecessor's real `completed` is a hard lower bound;
- every stage finished no later than the bolt did.

So `started` is now `max(created, previous bolt's completed)`, ordered by real
completion rather than by bolt id — three bolts completed out of id order, and
using id order would have produced a fresh contradiction for exactly those three.

Per-stage times are **not** interpolated across the envelope. Spreading five stages
evenly between two real endpoints would manufacture the same plausible-looking
precision that caused this in the first place. Each stage instead carries the
bolt's real completion, meaning *finished no later than this*; the stage order is
preserved by the array, which was never in doubt.

These are **bounds, not measurements**, and every rebuilt bolt is marked
`timestamps_reconstructed: true` so no reader mistakes one for the other.

The missing test stages were a cleaner case: all 45 bolts carry a test artifact on
disk, so each added entry names a real file, and the repair script throws rather
than record a stage it cannot evidence.

## Defects found by end-to-end testing

Listed because they are the strongest argument for Steps 29 and 30 existing at all.
**None was reachable from a unit test** — every service passed when tested alone.

1. The weigh view named four blockers and offered no control to clear any of them.
2. A dead scale left a stale weight on the readout — the most dangerous failure in the
   product, because a large confident number is trusted.
3. SSE teardown was not scoped to its own connection, so changing component killed the
   stream that had just replaced it.
4. Five bodyless POSTs were rejected by Fastify before reaching their routes. The batch
   was weighed, recorded, posted and audited correctly; only the acknowledgement failed.
   **The station worked and told the operator it had not.**
5. The dummy scale could start a pour and never stop one, which made re-tare impossible
   to demonstrate.

Full write-ups: [STEP-28 validation.md](docs/evidence/STEP-28-ui-validation/validation.md)
and [STEP-30-failure-tests.md](docs/evidence/STEP-30-failure-tests.md).

## Evidence index

| Step | Artifact |
|---|---|
| 08 | [ui-analysis.md](docs/evidence/STEP-08-ui-analysis/ui-analysis.md) — 20 findings |
| 17 | [STEP-17-dummy-data.json](docs/evidence/STEP-17-dummy-data.json) |
| 18 | [STEP-18-api-tests.txt](docs/evidence/STEP-18-api-tests.txt) |
| 19 | [STEP-19-network.txt](docs/evidence/STEP-19-network.txt) — Rule 5 |
| 24 | [STEP-24-overshoot-decision.md](docs/evidence/STEP-24-overshoot-decision.md) — D-13 |
| 28 | [validation.md](docs/evidence/STEP-28-ui-validation/validation.md) + 3 screen comparisons |
| 29 | [playwright-report/](docs/evidence/STEP-29-playwright-report/index.html) · [e2e-video.mp4](docs/evidence/STEP-29-e2e-video.mp4) |
| 30 | [STEP-30-failure-tests.md](docs/evidence/STEP-30-failure-tests.md) — 11 scenarios |
| 31 | [STEP-31-project-status.md](docs/evidence/STEP-31-project-status.md) / `.png` |
| 32 | [STEP-32-final-dashboard.png](docs/evidence/STEP-32-final-dashboard.png) + 3 tabs |
| 33 | [STEP-33-final-validation.md](docs/evidence/STEP-33-final-validation.md) / `.png` |
| 35 | [demonstration.mp4](docs/evidence/STEP-35-demonstration/demonstration.mp4) · [transcript.txt](docs/evidence/STEP-35-demonstration/transcript.txt) · [part-7-ticket.png](docs/evidence/STEP-35-demonstration/part-7-ticket.png) |
