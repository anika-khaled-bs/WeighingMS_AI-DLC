# WeighingMS — Assisted Dyestuff Weighing Station

An operator-facing weighing station for a dyehouse: select a batch from the MES, weigh
each dyestuff component to target within tolerance, and post the result back with a full
traceability record.

Built with the [specs.md](https://specsmd.ai) AI-DLC framework. The scale, barcode
scanner, label printer and OrgaTEX MES are **simulated as real services**, not mocked —
they run as their own HTTP server and can be faulted at will.

```
pnpm install
pnpm dev
```

Then open **http://127.0.0.1:5173** and sign in with badge `BADGE-OP-1`, PIN `482913`.

---

## What `pnpm dev` starts

| Tier | Port | What it is |
|---|---|---|
| Dummy devices | 4001 | Scales, scanner, printer, OrgaTEX MES |
| Station API | 4000 | Fastify + SQLite. Owns every business rule |
| Web UI | 5173 | React, proxying `/api` to 4000 |

Ctrl-C stops all three.

| Flag | Effect |
|---|---|
| `pnpm dev --no-build` | Skip the build when `dist/` is current |
| `pnpm dev --no-seed` | Start with no demo operators (you will not be able to log in) |

> ⚠️ **`pnpm dev` is for development and demos only.** It sets
> `STATION_SEED_OPERATORS=true`, which enables the seed and reset routes and plants known
> PINs. Those routes are opt-in precisely so they cannot reach a real station.

## Demo credentials

| Role | Badge | PIN | Use |
|---|---|---|---|
| Operator | `BADGE-OP-1` | `482913` | Normal weighing |
| Supervisor | `BADGE-SUP-2` | `771204` | Tolerance overrides |

## Walking through a batch

There is no physical scale, so **material is poured through the device API**. That is the
point of Rule 5 — the station never drives the scale, it only reads it.

### 1 · Select the batch

Sign in, then pick **B-24187**. `B-24188` is deliberately unselectable and says why: the
MES has not released it.

### 2 · Prepare the first component

Blue RSPL, on `SCALE-3KG`. Seat the empty container on the pan first:

```bash
curl -X POST http://127.0.0.1:4001/api/scales/SCALE-3KG/load \
  -H 'content-type: application/json' -d '{"grossQty":"214"}'
```

Then in the UI, fill the four preparation fields: scan code `DYE-1180`, lot `2026-0341`,
container `C-09`, and press **Tare**. Each field disappears as the server confirms that
blocker is cleared.

### 3 · Pour

```bash
curl -X POST http://127.0.0.1:4001/api/scales/SCALE-3KG/pour \
  -H 'content-type: application/json' \
  -d '{"targetQty":"1240.0","toleranceQty":"6.0","mode":"ok"}'
```

The readout climbs live at 20 Hz. Once it settles inside the band, **F1 · OK** enables.
Press it, and the next component becomes active.

`mode` is `ok`, `over` or `under`. Try `over` to watch confirmation stay blocked and the
surplus appear.

### 4 · The remaining four

| # | Component | Code | Lot | Container | Tare | Scale | Target | Tolerance |
|---|---|---|---|---|---|---|---|---|
| 1 | Remazol Brill. Blue RSPL | `DYE-1180` | `2026-0341` | `C-09` | `214` | `SCALE-3KG` | `1240.0` | `6.0` |
| 2 | Remazol Red RB | `DYE-2204` | `2026-0298` | `C-11` | `214` | `SCALE-3KG` | `386.0` | `2.0` |
| 3 | Remazol Yellow RGB | `DYE-4471` | `2026-0387` | `C-12` | `214` | `SCALE-3KG` | `94.0` | `0.5` |
| 4 | Sodium Sulphate | `AUX-0101` | `2026-0112` | `D-03` | `1.850` | `SCALE-32KG` | `24.000` | `0.120` |
| 5 | Soda Ash | `AUX-0107` | `2026-0155` | `D-05` | `1.850` | `SCALE-32KG` | `9.600` | `0.048` |

The scale switches from 3 kg to 32 kg at component 4 because of capacity, not because a
label says so. Note that `SCALE-32KG` works in **kilograms**, so its tare and target are
`1.850` and `24.000`.

After the fifth, the batch completes: total **35.3904 kg**, posted to OrgaTEX, ticket
ready to print.

### 5 · Check it actually arrived

```bash
curl http://127.0.0.1:4001/api/consumption   # what the MES received
curl http://127.0.0.1:4001/api/tickets       # what the printer received
```

Read back from the **devices**, not the station. A station that believes it posted is not
evidence that anything arrived.

## Breaking things on purpose

Any device can be faulted live, and cleared the same way with `"faulted": false`:

```bash
curl -X POST http://127.0.0.1:4001/api/scenario/faults/scale \
  -H 'content-type: application/json' -d '{"faulted":true}'
```

| Target | What happens |
|---|---|
| `scale` | Readout **blanks** rather than freezing. A stale number is the dangerous failure |
| `calibration` | Scale reports numbers but refuses to weigh — "call a technician" |
| `orgatex` | Queue serves from cache and says so; completed batches queue for posting |
| `printer` | Ticket queues; the batch stays complete and posted |
| `scanner` | Login offers manual operator-id entry (ADR-8) |

Reset the scenario to its seed state at any time:

```bash
curl -X POST http://127.0.0.1:4001/api/scenario/reload
```

## Other commands

| Command | What it does |
|---|---|
| `pnpm build` | Build all packages |
| `pnpm test` | 573 unit tests |
| `pnpm e2e` | 19 Playwright tests against the real stack |
| `pnpm lint` | ESLint, including the NFR-16 and Rule 5 guards |
| `pnpm typecheck` | All packages plus the E2E harness |

`pnpm e2e` manages its own servers on ports 4000/4001/4173, so stop `pnpm dev` first or
the ports collide.

## Layout

```
packages/shared     Quantity, tolerance, weighing maths. No I/O. NFR-16 lives here
packages/api        Station server: batches, session, scale, audit, ticketing
packages/dummies    Simulated scale, scanner, printer and OrgaTEX MES
packages/web        React UI. No business rules (Boundary B5)
e2e/                Playwright suites and the shared harness
memory-bank/        AI-DLC artifacts: intent, units, stories, bolts, ADRs
docs/evidence/      Workbook step evidence
```

## Reading the project

| Document | What it covers |
|---|---|
| [FINAL-EVIDENCE.md](FINAL-EVIDENCE.md) | Requirement → code → test → evidence matrix |
| [Step 33 validation](docs/evidence/STEP-33-final-validation.md) | What was built, and what the evidence does **not** support |
| [Step 28 UI validation](docs/evidence/STEP-28-ui-validation/validation.md) | Working app vs. the supplied prototype |
| [Step 30 failure tests](docs/evidence/STEP-30-failure-tests.md) | 11 failure scenarios |
| [Decision index](memory-bank/standards/decision-index.md) | ADR-1 … ADR-8 |

## Notes and limits

- **The database persists.** `weighingms.sqlite` in the repo root survives restarts, by
  design (NFR-06). Delete it to start clean.
- **The dummies are our own work.** They are faithful to the brief as we read it, but if
  that reading is wrong, the dummy and the station are wrong in the same direction and
  every test still passes. A real SETEX endpoint and a real scale protocol are the only
  cure.
- **Nothing here has met an operator**, real gloves, or dyehouse lighting. NFR-07's 15 mm
  touch targets are asserted because the requirement says 15 mm, not because anyone has
  confirmed that is enough for these gloves.
