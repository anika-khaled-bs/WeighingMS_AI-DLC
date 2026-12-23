# Step 28 — UI/UX validation

Working application compared against `docs/customize-weighing-station.html`.

This closes the loop opened at Step 8, where the prototype was read as three separate
layers — **BEHAVIOUR** (what it does, which is requirement evidence), **MARKUP** (what
it only draws), and **HARNESS** (its own simulation scaffolding). Step 8 recorded 20
findings. This document states, for each comparison axis, what the prototype does, what
the implementation does, and **why they differ where they do**.

A difference is not automatically a defect. Several are the point: the prototype
embeds business rules in the browser, and Boundary B5 forbids that.

## How this was measured

Every claim below is asserted in [`e2e/station.spec.ts`](../../../e2e/station.spec.ts),
run by Playwright against the **real stack** — dummy devices on `:4001`, the station API
on `:4000`, the production UI build served by `vite preview` on `:4173`. No mocks. A
mocked scale would not exercise the SSE stream, the silence detection, or the render lag
that two of these tests exist to measure.

```
7 passed (37.4s)
```

Report: [`STEP-29-playwright-report/`](../STEP-29-playwright-report/index.html).

---

## Screen 1 · Select batch

![screen 1](screen-1-comparison.png)

| | Prototype | Implementation |
|---|---|---|
| Rows | Static markup. **No row has a click handler** (Finding 2.1) despite the caption "Or touch a row below" | Rendered from `GET /api/queue`. [`STEP-19-network.txt`](../STEP-19-network.txt) is the captured evidence |
| Refusal | Not represented | Refused rows are `disabled` and **say why before being touched** |
| Selection | Unguarded `showView()` (Finding 1.1) | `POST /api/batches/select`; the server decides |

**Why it differs.** Discovering that a batch is unselectable by touching it is poor
interaction at a machine, and `QUEUED` batches are refusable per **D-06**. The refusal
reason is a typed server value translated at the UI (NFR-11), not a sentence invented in
the browser.

Asserted: `B-24187` enabled, `B-24188` disabled and reading "Not released".

## Screen 2 · Weigh

![screen 2](screen-2-comparison.png)

| Axis | Prototype | Implementation | Source |
|---|---|---|---|
| **Live weight** | `run()` ramps a JS counter (HARNESS) | SSE at 20 Hz from the dummy scale; the station never drives the device | ADR-4 |
| **Zones** | 3 used + `near` as colour only (Finding 4.2) | 4 zones, `near` carries a server-side meaning | ADR-6 |
| **Tolerance** | `target × 0.9` for `near` — no business source (Finding 10.3) | Absolute, from OrgaTEX. **Not derived as 0.5%** | ADR-6 |
| **Band axis** | `max` reused as the axis (Finding 10.5) | Axis derived per component; band kept visible | — |
| **Scale** | The word `automatic` beside a stored string (Finding 10.2) | Selected by capacity (smallest that fits) — see correction below | D-04 |
| **Tare** | Known in advance per container (P-A7) | Live `POST /api/scales/:id/tare`, refused while unstable | — |
| **Surplus** | `actual − target` (Finding 10.1) | `actual − (target + tol)` | **D-13** |
| **Override** | Sets one string; implements nothing (Finding 10.6) | Supervisor credential + reason, audited, marked on the ticket | ADR-7 |
| **F-keys** | Labels, not bindings (Finding 3.1) | Bound | FR-31 |
| **Quit** | Aliased to `reset()` (Finding 3.2) | Distinct server operation | — |

### Tolerance — the decisive case

Yellow RGB is ±0.5 g on a ~125 g axis. Rendered naively the band is a hairline and the
operator cannot see what they are aiming at. Asserted: band width > 4 px for every
component.

**ADR-6 is the substantive departure.** The five seed tolerances are 0.484 %, 0.518 %,
0.532 %, 0.500 % and 0.500 % of target — clustered near half a percent but *not* a
consistent fraction. Deriving 0.5 % would narrow Yellow RGB's band by 6 % and silently
reject readings that are in fact acceptable. Tolerance is stored, not computed.

### Component progression

Prototype: "first pending in recipe order" (Finding 7.1), and switching components
silently discards work in progress (Finding 7.2). Implementation: the server owns the
active component; there is no client-side `activeIdx`. The rail reflects server state.

### Scale switching

Components 1–3 run on `SCALE-3KG`, components 4–5 on `SCALE-32KG`.

> **Correction.** This section originally claimed the switch was "a consequence of
> capacity, not a label", citing the five-component run. That claim was wrong when
> written. The recipe carries a `scaleId` per component, so crossing both scales
> proved only that the UI rendered what the MES sent — `routeComponent()` was
> never called outside its own unit tests, and `loadRegistry()` never at all, so
> the registry was permanently empty and selection could not have run.
>
> Found by running the app by hand. D-04 is now wired and the assertion replaced
> with one that fails when it is unwired. The prototype's Finding 10.2 —
> "automatic is a claim, not an algorithm" — applied to this implementation too,
> for longer than it should have.

## Screen 3 · Confirm & print

![screen 3](screen-3-comparison.png)

| | Prototype | Implementation |
|---|---|---|
| Total | **35.322 kg** | **35.3904 kg** |
| Compensation table | Static markup, computed by nothing (Finding 10.4) | Not shown — P-A2 is unresolved (Q25) and inventing it would be Rule 2 |
| Sync state | Immediate success assumed (P-A9) | "Recorded locally" and "accepted by OrgaTEX" are **separate states** |
| Ticket | Markup | Rendered server-side; the preview *is* the payload |

**The total legitimately differs.** 35.322 kg is arithmetically correct for the
prototype's own invented actuals. This station computes from what the dummy scale
actually dispensed. A UI that reproduced 35.322 kg would be hard-coding scenario data —
Rule 5. My own first test expected 35.322 and was wrong.

---

## The two measurements the UI bolts recorded as owed

Both were impossible under jsdom, which performs no layout and has no event loop
fidelity. Both are now asserted in a real browser.

**NFR-07 — touch targets ≥ 15 mm** (owed by bolt 045). 15 mm is a *physical* measure, so
a pixel count is meaningless without a DPI. At the CSS reference of 96 dpi, 15 mm ≈ 57 px,
and `deviceScaleFactor: 1` is pinned in the Playwright config so a retina factor cannot
silently halve it. Asserted: zero offenders across every rendered `button`, `input` and
`[role="button"]`.

**NFR-01 — displayed lag ≤ 200 ms** (owed by bolt 043). Bolt 013 asserted sampling and
transport at p95 ≤ 100 ms. This is the remaining half, measured in-browser against the
server's `sentAt`. **Measured: 1 ms p95**, against a 100 ms budget.

---

## Defects this step found

Four, none of which any unit test could have caught, because each service was reachable
from its own test.

**1 · The weigh view stated blockers it offered no way to clear.** It displayed
`NOT_VERIFIED · NO_LOT · NO_CONTAINER · NO_TARE` and had no control that addressed any of
them. A screen that names a problem it cannot let you fix is worse than one that says
nothing. Fixed by [`Prepare.tsx`](../../../packages/web/src/features/Prepare.tsx).

**2 · A dead scale left a stale weight on the readout.** The most dangerous failure in
the product: a large, confident number the operator trusts. Found because the server
stopped sending and the browser kept rendering its last frame. The cause was a
`frame?.liveQty ?? view.liveQty` fallback — a `null` from the stream fell through to the
stale snapshot. Fixed on **both** legs: the server now emits an explicit silence frame,
the client times out at 2 s, and the `??` fallback is gone. Asserted as FR-30.

**3 · The SSE teardown was not scoped to its own connection.** When the active component
changed, the browser opened the new stream before the server noticed the old one closing,
and the closing connection's cleanup tore down the subscription the new one had just
created. The readout went dead with no error anywhere. Surfaced only on the fifth
component, because that is the one transition where the scale does not also change.
`watch()` now returns a token and `stopWatching(token)` is a no-op if superseded.

**4 · Five bodyless POSTs were rejected with a bare 400.** `complete`, `print`, `quit`,
`logout` and `next-batch` all declared `Content-Type: application/json` and sent nothing,
which Fastify refuses *before the route runs*. The symptom was a "Bad Request" alert on a
screen whose own request had succeeded.

Defect 4 is the one worth dwelling on. Every unit test passed, every integration test
passed, and the batch was correctly recorded server-side — the write-back and the audit
trail were all complete. Only the acknowledgement failed. The station worked and the
operator was told it had not.

---

## What is deliberately absent

| Not built | Why |
|---|---|
| Surplus compensation table | P-A2 / Q25 unresolved — the brief's highest-risk assumption. Building it would invent a requirement (Rule 2) |
| Calibration | Finding 10.7 — FR-14 has no reference behaviour and no answer to Q-P18 |
| Localisation | P-A11 / Q35. Text is externalised per NFR-11; no second locale exists to validate against |

## Verdict

Every BEHAVIOUR-layer element of the prototype is reproduced or deliberately superseded
with a recorded decision. No MARKUP-layer element was treated as a requirement. No
HARNESS-layer element survived into the product — the weight ramp is a real device
stream, and the batch total is computed from real records.

The three numbers that differ from the prototype (total, surplus, tolerance derivation)
each differ because of a recorded decision: Rule 5, **D-13**, **ADR-6**.
