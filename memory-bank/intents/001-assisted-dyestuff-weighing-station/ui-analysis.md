---
intent: 001-assisted-dyestuff-weighing-station
phase: inception
artifact: ui-analysis
source: docs/customize-weighing-station.html
status: complete
created: 2026-12-21T08:02:10Z
updated: 2026-12-23T07:30:00Z
---

# UI/UX Analysis: `customize-weighing-station.html`

Analysis of the supplied prototype **as a functional prototype**, not a redesign. Every finding cites the
prototype by line number. No code was written and no behaviour was changed.

## How to read this document

The prototype mixes three different kinds of content, and conflating them is the main risk at this step:

| Layer | What it is | Authority |
|---|---|---|
| **BEHAVIOUR** | Logic that actually executes in the `<script>` block (lines 673–870) | **High** — this is the real interaction specification |
| **MARKUP** | Static HTML that *looks* functional but has no code behind it | **None** — it is a drawing of an intention |
| **HARNESS** | Demo scaffolding for the FCI meeting, outside the product | **Excluded from scope** |

The distinction matters because several of the most important-looking elements on screen — the batch queue
rows, the surplus compensation table, the function keys, the ticket — are **MARKUP**. Treating them as
behaviour would mean inheriting invented numbers as if they were agreed rules.

The prototype states this about itself (line 419): *"Not a specification. Values, layout and terminology are
our assumptions, drawn from a one-page description."* And line 645: it exists *"to make three assumptions
falsifiable."*

---

## 1 · Screen inventory

Three product views, all present in the DOM simultaneously and toggled by the `.active` class
(`showView`, lines 829–836).

| # | View | DOM id | Lines | Boot state |
|---|---|---|---|---|
| 1 | Select batch | `v-queue` | 448–487 | inactive |
| 2 | Weigh | `v-weigh` | 490–564 | **active** (line 490) |
| 3 | Confirm & print | `v-done` | 567–616 | inactive |

Two persistent chrome regions, present across all three views:

| Region | DOM | Lines | Contents |
|---|---|---|---|
| Top bar | `.topbar` | 440–445 | Brandmark `WeighingMS · STATION 01`; breadcrumb `BATCH B-24187 · ORDER SO-9931 · MACHINE JET-04`; operator chip `R. Karim · Shift A` |
| Status strip | `.strip` | 618–627 | `SCALE 3 kg · READY`, `SCALE 32 kg · READY`, `SCANNER`, `PRINTER`, `ORGATEX · LINKED 07:41`, language `EN`, clock |

**HARNESS — not product.** The screen switcher and simulation buttons (`.controls`, lines 422–434), the
explanatory notes (`.notes`, 633–665), the footer (667–670), the commented-out masthead (411–420), and the
question-pin overlay (`#pin-toggle`, lines 842–845). These exist to run a meeting. They must not be rebuilt.

**Finding 1.1 — the view switcher is unconditional.** `showView` has no guard. In the prototype an observer
can jump to *Confirm & print* without weighing anything. The real product must reach view 3 only by
completing all components (see §7).

---

## 2 · UI components

### View 1 · Select batch

| Component | Lines | Layer | Note |
|---|---|---|---|
| Scan prompt with animated beam | 450–456 | MARKUP | *"Scan a batch card to begin"*. **No scanner input handler exists anywhere in the script.** |
| Batch queue table | 458–484 | **MARKUP** | 7 columns: Batch · Order · Machine · Fabric/lot · Shade · Comp. · Status. Four hard-coded `<tr>`. |
| Status tag | 466, 471, 476, 481 | MARKUP | `.tag now` = WEIGHING; `.tag` = QUEUED |
| Selected-row highlight | 463 | MARKUP | `class="sel"` fixed on B-24187 |

**Finding 2.1 — the queue is not interactive.** The sub-caption says *"Or touch a row below"* (line 454), but
no `<tr>` carries a click handler and the script never queries the table. Batch selection is **entirely
undemonstrated**. The prototype answers nothing about selection behaviour; the rules must come from
FR-02/FR-03 and decision D-06.

### View 2 · Weigh

| Component | Lines | Layer | Note |
|---|---|---|---|
| Recipe rail header | 494–498 | BEHAVIOUR | `Recipe · Teal 4C`, batch id, `<span id="rail-done">` of 5 weighed — count is live (line 715) |
| Component list | 499, `renderComps` 696–716 | BEHAVIOUR | Rendered from the `components` array. Per row: colour swatch, name, code, scale short name, target qty, state label |
| Component identity header | 504–507 | BEHAVIOUR | Name + `CODE · LOT · CONTAINER · TARE` (repainted at line 741) |
| Scale badge | 508–512 | BEHAVIOUR | Shows selected scale + the word `automatic` — but see Finding 10.6 |
| Three-cell readout | 515–528 | BEHAVIOUR | `Weighed now` (live, zone-coloured) · `Still to weigh` · `Target` |
| Progress bar | 530–535 | BEHAVIOUR | Four layers: track, `fill`, tolerance `band`, `target-line` |
| Bar caption | 536–540 | BEHAVIOUR | `0` · `TOLERANCE ±x (lo – hi)` · axis maximum |
| Status line | 541 | BEHAVIOUR | Single sentence of operator instruction, zone-coloured |
| Surplus panel | 544–554 | **MIXED** | Visibility is BEHAVIOUR (line 778); **all content is MARKUP** — see §10.4 |
| Action buttons | 556–561 | BEHAVIOUR | `OK · Confirm` (F1), `Re-tare` (F2), `Quit` (F4), `Supervisor override` |

### View 3 · Confirm & print

| Component | Lines | Layer | Note |
|---|---|---|---|
| Completion summary | 569–582 | MARKUP | 6 rows, all static values |
| Action buttons | 583–586 | **MARKUP** | `Print ticket` (F1), `Next batch` (F3) — **no event listeners** |
| Ticket preview | 590–610 | MARKUP | Header block, component TGT/ACT table, `ALL WITHIN TOLERANCE`, barcode, batch id |
| Barcode | 608, 848–856 | HARNESS | 52 bars from a linear-congruential generator. **Encodes nothing.** Decorative |
| Self-disclaimer | 611–613 | — | *"Label content is invented."* |

### Design tokens

A dark HMI palette is defined as CSS custom properties (`--hmi-*`) with a separate light palette for the
surrounding page (`--page-*`). Per decision **D-01** these tokens and the CSS are reused verbatim; only the
JavaScript is rewritten from approved requirements.

---

## 3 · User actions

Actions that **execute** in the prototype:

| # | Action | Trigger | Lines | Effect |
|---|---|---|---|---|
| A1 | Select a recipe component | Click component row | 711, 718–724 | Makes it active, resets live weight to 0 |
| A2 | Confirm weighing | `#btn-ok` | 814–822 | Records actual, marks done, advances |
| A3 | Re-tare | `#btn-retare` | 811 | Calls `reset()` — zeroes the display only |
| A4 | Quit | `#btn-quit` | 812 | Calls `reset()` — **identical to re-tare** |
| A5 | Request supervisor override | `#btn-override` | 824–826 | Sets status text; changes nothing else |
| A6 | Switch view | `.seg button` | 837–839 | HARNESS |
| A7 | Simulate dispense / overshoot / reset | `#sim-*` | 802–810 | HARNESS |

Actions that are **drawn but not wired**:

| # | Action | Evidence |
|---|---|---|
| A8 | Scan a batch card | Line 450 prompt; no handler |
| A9 | Touch a queue row to select a batch | Line 454 caption; no handler |
| A10 | Print ticket | Line 584; no handler |
| A11 | Next batch | Line 585; no handler |
| A12 | Any function key (F1–F4) | Labels at 557–559, 584–585; **no `keydown` listener in the entire file** |
| A13 | Operator login | Operator chip is static text (line 444) |

**Finding 3.1 — F-keys are labels, not bindings.** The brief requires physical function-key operation and
NFR-07 requires gloved use. The prototype demonstrates neither. Keyboard handling is a genuine gap to be
specified from requirements, not copied.

**Finding 3.2 — Quit is unimplemented.** It is bound to `reset()`, the same function as Re-tare. Whatever
"quit" means — abandon component, abandon batch, log out — the prototype does not say.

---

## 4 · Application states

### 4.1 Component state (`state` field, lines 678–682)

Three values: `pending` → `active` → `done`.

| State | Rail label | Selectable | Line |
|---|---|---|---|
| `pending` | `PENDING` | yes | 709 |
| `active` | `WEIGHING` | yes (no-op) | 709 |
| `done` | `✓ <actual>` | **no** — guarded | 709, 719 |

**Finding 4.1 — `done` is terminal in the UI.** `select()` returns immediately for a done component
(line 719). This is consistent with **DR-02** (records immutable once confirmed) and is the prototype's only
expression of that rule. Note the prototype enforces it by *hiding the path*, not by refusing an action — the
real product also needs the server-side refusal.

### 4.2 Tolerance zone (`zone()`, lines 729–735)

**Four** zones, derived purely from the live value:

```js
function zone(v) {
  var k = c();
  if (v > k.target + k.tol) { return "over"; }   // strictly greater
  if (v >= k.target - k.tol) { return "ok"; }    // inclusive lower bound
  if (v >= k.target * 0.9)   { return "near"; }
  return "under";
}
```

| Zone | Condition | Status line | Confirm enabled |
|---|---|---|---|
| `under` | `v < target × 0.9` | `DISPENSE — n REMAINING` | no |
| `near` | `target × 0.9 ≤ v < target − tol` | `DISPENSE — n REMAINING` | no |
| `ok` | `target − tol ≤ v ≤ target + tol` | `WITHIN TOLERANCE — PRESS OK TO CONFIRM` | **yes** |
| `over` | `v > target + tol` | `OVER TOLERANCE — SURPLUS +n` | no |

**Finding 4.2 — `near` is presentation-only.** It changes `data-zone` (and therefore colour) on the bar and
the live cell, but it produces the *same status text as `under`* (lines 774–776) and has *no effect on
gating*. It is an approach cue, not a business rule. It appears nowhere in the brief. Carried as
presentation-only; logged as a Known Gap.

**Finding 4.3 — the band is inclusive at both ends.** `ok` uses `>=` on the lower bound and `over` uses a
strict `>` on the upper. So exactly `target − tol` and exactly `target + tol` both confirm. This matches the
Workbook Step 22 boundary cases precisely (94.0 g ± 0.5 g: 93.4 refuse / 93.5 confirm / 94.5 confirm /
94.6 refuse) and is the single most important rule extracted from this prototype.

### 4.3 Views and session

View state is three CSS classes (lines 829–836) with no model behind it. Session state is three
module-scoped variables (685–687): `activeIdx`, `now`, `timer`. **Nothing is persisted. There is no
network call of any kind in the file.**

**Finding 4.4 — the prototype boots mid-batch.** `activeIdx = 2` with components 0 and 1 already `done`
(line 685, 678–679). It never demonstrates starting a fresh batch, nor finishing one from a cold start.

---

## 5 · Data displayed

### Per component (the `components` array, lines 677–683)

| Field | Type | Example | Displayed at |
|---|---|---|---|
| `id` | string | `DYE-4471-Y` | not displayed |
| `name` | string | `Remazol Yellow RGB` | rail, weigh header |
| `code` | string | `DYE-4471` | rail sub-label, weigh meta |
| `color` | hex | `#d9a520` | rail swatch |
| `target` | number | `94.0` | rail qty, Target cell, bar target line |
| `unit` | `g` \| `kg` | `g` | all three readout cells |
| `tol` | number | `0.5` | bar caption, band geometry |
| `scale` | string | `3 kg precision` | scale badge, rail sub-label |
| `max` | number | `125` | bar axis maximum only |
| `state` | enum | `active` | rail state label |
| `actual` | number \| null | `null` | rail `✓` label once done |
| `lot` | string | `2026-0387` | weigh meta |
| `cont` | string | `C-12` | weigh meta |
| `tare` | number | `214` | weigh meta |

Seed recipe — **Teal 4C**, batch B-24187, five components:

| # | Component | Code | Target | Tol | Tol as % | Scale | Axis max | Tare |
|---|---|---|---|---|---|---|---|---|
| 1 | Remazol Brill. Blue RSPL | DYE-1180 | 1240.0 g | ±6.0 g | 0.48% | 3 kg precision | 1600 | 214 g |
| 2 | Remazol Red RB | DYE-2204 | 386.0 g | ±2.0 g | 0.52% | 3 kg precision | 520 | 214 g |
| 3 | Remazol Yellow RGB | DYE-4471 | 94.0 g | ±0.5 g | 0.53% | 3 kg precision | 125 | 214 g |
| 4 | Sodium Sulphate | AUX-0101 | 24.000 kg | ±0.120 kg | 0.50% | 32 kg floor | 32 | 1.850 kg |
| 5 | Soda Ash | AUX-0107 | 9.600 kg | ±0.048 kg | 0.50% | 32 kg floor | 14 | 1.850 kg |

Note the `id`/`code` mismatch on row 1: `DYE-4471-B` carries code `DYE-1180`, while row 3 `DYE-4471-Y`
carries code `DYE-4471`. The `id` prefixes are not a reliable key. Use `code`.

### Elsewhere

- **Batch context** — batch, order, machine, shade, fabric/lot, component count, status (lines 442, 460–482)
- **Operator** — name, shift (line 444)
- **Device status** — two scales, scanner, printer, OrgaTEX link + timestamp (618–623)
- **Locale** — `EN` (line 625)
- **Clock** — `07:47:03`, incremented by a counter (858–865). **Simulated, not wall-clock.**
- **Completion summary** — 5 of 5, all-within-tolerance YES, total dispensed 35.322 kg, elapsed 6 min 41 s,
  operator, `Written to OrgaTEX CONFIRMED 07:48:22` (572–577)

The summary total is internally consistent with the ticket actuals (1241.5 + 385.4 + 94.2 g + 23.980 +
9.621 kg = 35.3221 kg), and every ticket actual genuinely falls inside its band — so `ALL WITHIN TOLERANCE`
is true of this data set. The data is coherent; it is simply invented.

---

## 6 · Data required

Data the product needs that the prototype **displays but does not source**, or needs and never shows:

| Need | Why | Prototype status |
|---|---|---|
| Batch queue with status | View 1 | Hard-coded markup |
| Recipe lines for a batch | View 2 | Hard-coded array |
| Tolerance per component | Gating | Supplied as data; origin unstated (pin Q24) |
| **Scale capacity and resolution** | Scale selection (D-04) | **Absent.** `max` is an axis range, not a capacity — see Finding 10.5 |
| Live weight stream | Live cell, bar | Simulated locally |
| Stability / settled flag | Whether a reading may be confirmed | **Absent** (pin Q16) |
| Tare value and its origin | Weigh meta | Supplied as data; no tare command exists |
| Lot number and its capture path | Traceability | Supplied as data (pin Q28) |
| Container identity | Traceability | Supplied as data (pin Q29) |
| Operator identity + authentication | Traceability, override | Static text (pin Q37) |
| Supervisor authority | Override | **Absent** (pin Q33) |
| Timestamps (start, confirm, post) | Audit | Invented constants |
| Device health | Status strip | Static markup |
| Ticket layout | Printing | Invented (pin Q18) |

---

## 7 · State transitions

### Component progression (`#btn-ok`, lines 814–822)

```js
k.actual = now;
k.state  = "done";
var next = components.findIndex(function (x) { return x.state === "pending"; });
renderComps();
if (next === -1) { showView("done"); return; }
select(next);
```

**Finding 7.1 — progression is "first pending in recipe order", not "the next one along".** `findIndex`
rescans from index 0. Combined with `select()` demoting the previous active component back to `pending`
(line 720), a component the operator skipped is **not lost** — it returns to the pending pool and is picked
up later. That is a deliberate and sensible behaviour worth preserving.

**Finding 7.2 — switching components silently discards work in progress.** `select()` calls `reset()`
(line 722), zeroing `now` with no confirmation and no record. A half-dispensed component loses its reading.
Acceptable in a mock; in the product this needs either a confirmation or a reason not to need one.

Transition table:

| From | Event | Guard | To | Side effect |
|---|---|---|---|---|
| any component `active` | click another component | target not `done` | that one `active`, previous → `pending` | live weight zeroed |
| `active` + zone `ok` | `OK · Confirm` | button enabled only in `ok` | `done` | `actual = now`; rail count +1 |
| `done` | click | — | *(no change)* | guarded at line 719 |
| last `pending` confirmed | `OK · Confirm` | `findIndex === -1` | **view 3** | — |
| any | `Re-tare` / `Quit` | — | unchanged | live weight zeroed |
| zone `over` | `Supervisor override` | — | unchanged | status text only |

### Simulated weight (`run()`, lines 787–800)

```js
var step = Math.max(k.target * 0.004, remaining * 0.055);
```

34 ms tick; fast at first, easing as the target approaches — the comment says *"how a person actually
pours."* Landing points: **dispense** = `target + tol × 0.4` (inside the band); **overshoot** =
`target + tol × 4.8` (well over). Honours `prefers-reduced-motion` by jumping straight to the landing value
(line 791).

This is a **substitute for a scale feed**, and per Workbook Rule 5 it is exactly what the Dummy Scale API
must replace. The ramp shape is worth reproducing in the dummy so the UI is exercised realistically.

---

## 8 · Validation behaviour

The prototype validates **one thing**, and does it by disabling a control:

```js
$("btn-ok").disabled = (z !== "ok");                    // line 779
```

| Validation | Present | Mechanism |
|---|---|---|
| Confirm only within tolerance | **yes** | Button disabled outside zone `ok` |
| Re-confirm a done component | **yes** | `select()` guard, line 719 |
| Under-tolerance confirm blocked | **yes** | Same gate — `under` and `near` both disable |
| Over-tolerance confirm blocked | **yes** | Same gate |
| Stability before confirm | **no** | No settled/stable concept exists |
| Correct container / lot verified | **no** | Displayed, never checked |
| Correct scale in use | **no** | Asserted by the data, never verified |
| Batch status eligible for weighing | **no** | Selection is unwired |
| Operator authorised | **no** | No auth at all |
| Override path | **no** | Status text only |
| Negative or implausible weight | **no** | `Still to weigh` clamps at 0 (line 747); `now` never goes negative because it is simulated |

**Finding 8.1 — gating by `disabled` is insufficient on its own.** It is the right affordance, but the
product must also refuse the confirmation server-side: a disabled button is a UI state, not a rule.

---

## 9 · Integration points

Four external systems are **represented** in the prototype. None is **contacted** — there is no `fetch`,
`XMLHttpRequest`, `WebSocket` or `EventSource` anywhere in the file.

| System | Where it surfaces | Implied capability | Pin |
|---|---|---|---|
| **OrgaTEX MES** | Queue *"received from OrgaTEX at 06:12"* (454); strip `ORGATEX · LINKED 07:41` (623); `Written to OrgaTEX CONFIRMED 07:48:22` (577) | Read batch queue + recipe + tolerances + tare + lot; write actual consumption | Q6–Q13 |
| **Scales ×2** | Badge `3 kg precision` / `32 kg floor` (510); strip (619–620); live readout | Continuous weight read; automatic selection; tare | Q15, Q16 |
| **Barcode scanner** | Scan prompt (450–456); strip (621) | Read a batch card; implied operator badge | Q28 |
| **Ticket printer** | Strip (622); ticket preview (590–610); `Print ticket` (584) | Print a weighing ticket | Q18 |

This confirms the **IR-07** adapter boundary and the four Dummy APIs required by Workbook Steps 16–18. The
status strip also tells us each adapter must expose a **health state**, which the dummies therefore need too.

---

## 10 · Business rules embedded in the JavaScript

The substance of this step. Ten rules are genuinely encoded; the rest of the screen only looks like a rule.

**BR-P1 · Tolerance band is symmetric and absolute, and inclusive at both ends.**
`target − tol ≤ actual ≤ target + tol`. Lines 731–732. Tolerance arrives as an absolute quantity per
component, not a percentage. *(The five seed values happen to sit at 0.48–0.53% of target — a suggestive
pattern, but **inference, not a stated rule**. Modelled as data.)*

**BR-P2 · Confirmation is permitted only inside the band.** Line 779. Under-tolerance is refused just as
firmly as over-tolerance — the prototype never lets an operator confirm a short dose.

**BR-P3 · A confirmed component cannot be reopened.** Line 719. Supports DR-02.

**BR-P4 · Progression selects the first still-pending component in recipe order.** Lines 818–821. Skipped
components return to the pool rather than being lost.

**BR-P5 · A batch is complete when no pending component remains.** `findIndex === -1` → view 3. Line 820.

**BR-P6 · Display precision is unit-driven: 3 decimals for kg, 1 for g.** Lines 692–693. A fixed decimal
contract per unit, which is consistent with NFR-16.

**BR-P7 · "Still to weigh" never goes negative.** `Math.max(0, target − now)`, line 747. Once over target,
remaining reads 0 rather than a negative number.

**BR-P8 · Surplus is reported as `actual − target`.** Line 771.

> **Finding 10.1 — direct conflict with the brief.** Brief §16 defines surplus as *"Quantity dispensed above
> the tolerance **maximum**"* — i.e. `actual − (target + tol)`. The prototype computes `actual − target`.
> For Yellow RGB at 96.4 g the brief says surplus 1.9 g; the prototype says 2.4 g. **Unresolved — must be
> decided, not chosen silently.** Carried to Step 24 with the A-08 compensation question, since the two are
> the same conversation.

**BR-P9 · Each component carries its own scale assignment.** Lines 678–682; badge labelled `automatic`
(line 511).

> **Finding 10.2 — "automatic" is a claim, not an algorithm.** The scale is a stored string on each
> component. No selection logic exists. The rule comes from decision **D-04** (smallest scale whose capacity
> covers the target), not from this file.

**BR-P10 · Units are per component, and a single recipe mixes them.** Three components in g, two in kg,
within one batch. Totals are nonetheless reported in kg (line 574) — so unit conversion is required for
aggregation.

### What only *looks* like a rule

**Finding 10.3 — the `near` threshold (`target × 0.9`) has no business source.** See Finding 4.2.
Presentation-only.

**Finding 10.4 — the surplus compensation table is entirely static markup.** Lines 544–554. JavaScript
toggles one class (`$("surplus").classList.toggle("on", z === "over")`, line 778) and **nothing else**. The
header *"Surplus +2.4 g (+2.6%)"* is hard-coded and never recalculates — it does not match the simulated
overshoot it appears alongside. The two table rows (`24.000 → 24.624 kg`, `9.600 → 9.850 kg`) are typed into
the HTML. There is **no compensation algorithm in this prototype**.

> Check: 24.000 × 1.026 = 24.624 ✓, consistent with a flat +2.6% uplift. But 9.600 × 1.026 = 9.850 ✓ as well
> — so the table is a proportional scaling of the *remaining* components by the surplus percentage. That is
> an inferred shape, from two hard-coded rows, with no code behind it. The prototype's own notes call it
> *"deliberately a guess"* (line 638) and name it *"the single most valuable moment in the demo."*
>
> **This is why FR-22 was deliberately left unspecified at Checkpoint 2.** Confirmed: the prototype cannot
> supply the rule. Stands as the Step 24 decision.

**Finding 10.5 — `max` is a bar axis range, not scale capacity.** Used only at lines 751, 757–758, 766 to
scale the progress bar and position the tolerance band. Values (1600, 520, 125, 32, 14) are chosen so the
band is *visible*: Yellow RGB's ±0.5 g spans 0.8% of a 125 g axis, but would span 0.03% of a 3000 g axis —
invisible. **Wiring `max` to real scale capacity would make the tolerance band undrawable.** It is a
presentation parameter and must be derived per component, not taken from the device.

**Finding 10.6 — the override button implements nothing.** Lines 824–826 set one string:
`"OVERRIDE REQUESTED — AWAITING SUPERVISOR"`. The confirm button stays disabled; no authority is checked, no
event recorded. FR-23 has **no reference behaviour** in the prototype. Confirmed gap.

**Finding 10.7 — no calibration concept exists.** Nothing in the file addresses FR-14. Confirmed gap.

---

## 11 · Assumptions represented by the prototype

The prototype names its own three load-bearing assumptions (lines 644–649): that weight can be read
**continuously**, that **surplus compensation** means recalculating the remainder, and that **one operator
weighs one component at a time** against a queue owned by OrgaTEX. *"If any is wrong, the interaction
changes shape — not just the pixels."*

| # | Assumption embedded | Where | Brief ref | If wrong |
|---|---|---|---|---|
| P-A1 | Weight is readable **continuously** at display rate | Live cell, bar, ramp (787–800) | A-05, Q16 | The live readout and bar are **not buildable as drawn** (the prototype says so at line 517). Interaction becomes dispense-then-read |
| P-A2 | Surplus compensation = proportionally rescale remaining components | 544–554 | **A-08**, Q25 | Highest-risk assumption in the brief. Deferred to Step 24 |
| P-A3 | One operator, one component at a time, sequential | Whole weigh view | A-02 | Concurrency model changes |
| P-A4 | OrgaTEX owns the queue and the recipe | 454, 577 | C-01, C-02 | Ownership model changes |
| P-A5 | Tolerance is absolute, symmetric, per component | 731–732, 678–682 | A-07, Q24 | Banded or percentage tolerance changes the data model |
| P-A6 | Scale is chosen automatically | 511 | A-06 → resolved by **D-04** | Manual selection adds a step |
| P-A7 | Tare is known in advance per container | 678–682, 741 | A-11, Q29 | Needs a live tare command and a scale round-trip |
| P-A8 | Lot and container are known before weighing | 678–682 | Q28, Q29 | Needs scan-to-capture mid-flow |
| P-A9 | Write-back to OrgaTEX succeeds immediately | 577 | A-01, Q11/Q13 | Offline queue required — already in scope via **D-02** |
| P-A10 | One operator per shift, identified but unauthenticated | 444 | A-09 → resolved by **D-05** | Login step added — already in scope via **D-03** |
| P-A11 | Interface language is English | 625 | A-10, Q35 | Externalised text required — already covered by NFR-11 |
| P-A12 | Ticket content as drawn | 590–613 | A-04, Q18 | Layout is configuration (NFR-14), so this is low-cost |

Four of these (P-A6, P-A9, P-A10, P-A11) are already resolved or absorbed by approved decisions. **P-A1 and
P-A2 remain the two that can still change the shape of the product.**

---

## 12 · Questions the prototype cannot answer

| # | Question | Pin | Resolve at |
|---|---|---|---|
| Q-P1 | Continuous weight stream, or stabilised final value only? | Q16 | Dummy Scale API design (Step 16). Build to stream; keep the adapter swappable per IR-07 |
| Q-P2 | What does surplus compensation actually mean — and what if it cannot be compensated? | Q25, Q26 | **Step 24** |
| Q-P3 | Is surplus `actual − target` or `actual − (target + tol)`? | — | **Step 24** (Finding 10.1) |
| Q-P4 | Who may override a tolerance failure, and what is logged? | Q33 | FR-23 — no reference behaviour (Finding 10.6) |
| Q-P5 | How is a batch selected — scan, touch, or both? What is scanned? | Q10 | FR-02/FR-03 + Dummy Scanner. **Unwired in the prototype** (Finding 2.1) |
| Q-P6 | May a `QUEUED` batch be selected? | — | **Resolved — D-06: no.** Prototype implies yes by highlighting selectable rows; rejected |
| Q-P7 | Where do tolerances come from, and who sets them? | Q24 | OrgaTEX-owned per §9.3; dummy serves them |
| Q-P8 | Scale make, model, protocol, auto-selection threshold | Q15 | Threshold resolved by **D-04**; protocol is dummy-internal |
| Q-P9 | Is tare read from the scale or from master data? | Q29 | Brief-sourced per component; no tare command demonstrated |
| Q-P10 | How are lot numbers captured? | Q28 | Pre-loaded in the prototype; capture path unspecified |
| Q-P11 | One container per component, or per recipe? | Q29 | Prototype shows one per component (C-09, C-11, C-12, D-03, D-05) |
| Q-P12 | What is printed, in what symbology, on which printer? | Q18 | Layout is configuration (NFR-14); barcode encodes nothing today |
| Q-P13 | Does weighing continue offline and sync later? | Q13 | **Resolved — D-02: yes** |
| Q-P14 | Do operators log in individually? | Q37 | **Resolved — D-05: badge + PIN** |
| Q-P15 | Interface language? | Q35 | English this build (A-10); text externalised (NFR-11) |
| Q-P16 | What does *Quit* do? | — | Undefined (Finding 3.2). Needs a requirement |
| Q-P17 | What happens to a partially dispensed component on switch? | — | Silently discarded (Finding 7.2). Needs a requirement |
| Q-P18 | How is scale calibration surfaced? | — | Absent (Finding 10.7). FR-14 has no reference |

---

## Consequences for the build

1. **The tolerance rule is settled and testable.** BR-P1/BR-P2 match the Workbook Step 22 cases exactly,
   including inclusivity at both ends. This becomes `shared/tolerance.ts` with the boundaries as explicit
   test cases, not sampled values (per `coding-standards.md`).
2. **The progress bar needs its own axis parameter.** Not scale capacity (Finding 10.5). Derive per
   component — the prototype's `max` values show the intent.
3. **Three screens, four adapters.** Confirms the Step 16–18 Dummy API surface and that each adapter needs a
   health endpoint to drive the status strip.
4. **The Dummy Scale API should reproduce the ramp.** Fast-then-easing (line 796) with configurable landing
   points, so dispense and overshoot are both demonstrable (Workbook Step 22 and Rule 6).
5. **Four behaviours must be specified from requirements, not copied:** batch selection (unwired), keyboard
   and F-keys (unwired), supervisor override (stubbed), printing (unwired).
6. **Two assumptions remain live:** continuous weight (P-A1) and compensation semantics (P-A2/Finding 10.1).
   Step 24 decides the second. The first is absorbed behind the IR-07 adapter boundary so that being wrong
   costs one adapter, not the UI.
7. **Nothing invented in the markup is inherited as fact** — not the 35.322 kg total, not the compensation
   rows, not the ticket fields, not the barcode.
