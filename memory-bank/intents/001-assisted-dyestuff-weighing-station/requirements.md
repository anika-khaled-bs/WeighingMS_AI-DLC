---
intent: 001-assisted-dyestuff-weighing-station
phase: inception
status: complete
created: '2026-12-21T06:28:18Z'
updated: '2026-12-21T07:48:30Z'
---

# Requirements: Assisted Dyestuff Weighing Station

> **Intent approved at Checkpoint 1 — 2026-12-21T06:40:45Z.**
> **Requirements approved at Checkpoint 2 — 2026-12-21T07:48:30Z** (`APPROVE REQUIREMENTS`).
> FR-01…FR-35 and NFR-01…NFR-16 are the agreed basis for System Context, Units, Stories and Bolts.
> Changes from here on are **scope changes** and must be logged in `inception-log.md`.

---

## Reading this document

Every requirement is tagged with a **Basis**, because the two source artifacts do not carry equal authority and conflating them would hide real risk:

| Basis | Meaning |
|---|---|
| **CONFIRMED** | Stated in `brief.md` **and** demonstrated by the prototype. The least uncertain category available — note that *nothing* in the brief is confirmed by FCI |
| **ASSUMED** | Rests on a registered brief assumption (A-01…A-15). Cited inline |
| **DECIDED** | Resolved by an explicit human decision in this project (D-01…D-06). Was open; is now closed |
| **UNRESOLVED** | Genuinely open. Requirement states the behaviour we will build *for training* and names what must be settled |
| **DUMMY** | Training-only behaviour of a substitute integration. **Not a claim about any real interface** |

Quantities follow `coding-standards.md`: decimal, never floating point (NFR-16).

---

## Intent Overview

WeighingMS is an assisted dyestuff weighing station placing a guided, instrumented weighing step between the OrgaTEX MES and the operator who dispenses powder dyestuffs and dry auxiliaries against a dye recipe. It closes the traceability gap between recipe issue and actual consumption.

**WeighingMS does not replace OrgaTEX** (C-01, C-02) and **does not automate dispensing** (C-03). See the approved Intent framing, retained in full below under *Scope*.

---

## Business Goals

| Goal | Success Metric | Priority |
|---|---|---|
| **BO-01** Eliminate out-of-tolerance weighings reaching production | % of batches with all components inside tolerance | Must |
| **BO-02** Component-level traceability for every batch | % of weighings recording operator, timestamp, scale, lot, actual qty (baseline **0%**) | Must |
| **BO-03** Reduce shade rework from weighing error | Re-dye rate attributable to weighing (baseline TBE — A-14) | Must |
| **BO-04** Reconcile actual vs theoretical consumption | Variance per period (not measured today) | Must |
| **BO-05** Reduce shade-failure investigation time | Time from failure report to identified cause | Should |
| **BO-06** Preserve or improve operator throughput | Batch weighing time vs paper process (baseline TBE) | Must — **guard, not goal** |

---

# Functional Requirements

## 1 · Batch Queue

### FR-01: Display the OrgaTEX batch queue
- **Description**: The station retrieves the batch queue released for it from OrgaTEX and displays it as a table with columns **Batch · Order · Machine · Fabric/lot · Shade · Comp. · Status**. The queue shows the time it was received. The UI holds no batch data of its own — it renders only what the API returns.
- **Acceptance Criteria**:
  - `GET /api/batches` returns the queue; the view renders one row per returned batch
  - Columns and order match the prototype exactly
  - Seeded queue contains **B-24187** (5 comp, Teal 4C, JET-04), **B-24188** (5, Teal 4C, JET-07), **B-24190** (7, Navy 12, JET-02), **B-24191** (4, Rose 08, WINCH-01)
  - Searching the web bundle for a hard-coded batch array yields nothing (Workbook Rule 5)
  - Queue-received timestamp is displayed
- **Priority**: Must
- **Source**: BR-01, FR-01 · prototype view 1 (`#v-queue`)
- **Basis**: ASSUMED (A-01 — that OrgaTEX exposes a readable queue)

### FR-02: Reject selection of a batch not released
- **Description**: Only batches in status `RELEASED` or `WEIGHING` may be selected. Any other status is refused **with the reason shown**. `WEIGHING` is selectable so an interrupted session can be resumed (NFR-06).
- **Acceptance Criteria**:
  - Selecting a `RELEASED` or `WEIGHING` batch proceeds to the recipe
  - Selecting `QUEUED`, `CANCELLED` or `WEIGHED` is refused and the reason is displayed
  - Refusal is a defined UI state, not an error dialog or a silent no-op
- **Priority**: Must
- **Source**: BR-03, FR-03 · brief §9.2 `BATCH.status` enum
- **Basis**: **DECIDED (D-06)** — the prototype tags three rows `QUEUED` and lets them all be touched, which contradicts BR-03. Resolved in favour of the brief; the dummy seeds B-24187 as `WEIGHING` and the rest as `RELEASED` so the demo path works while FR-02's rejection path remains demonstrable (Step 30)

## 2 · Batch Selection

### FR-03: Select a batch by scan or touch
- **Description**: The operator selects a batch either by scanning its barcode or by touching its row. Both paths reach the same state.
- **Acceptance Criteria**:
  - Touching an eligible row selects that batch
  - Submitting a batch barcode via the scanner selects the matching batch
  - A scanned identifier not in the queue is refused with the reason shown
  - Selection issues `GET /api/batches/:batchId`
- **Priority**: Must
- **Source**: BR-02, FR-02 · prototype *"Scan a batch card to begin — or touch a row below"*
- **Basis**: ASSUMED (A-10 — that batch cards carry scannable barcodes)

### FR-04: Display batch context
- **Description**: Once selected, batch identity is persistently visible: batch, order, machine; and in the recipe rail the shade and component progress.
- **Acceptance Criteria**:
  - Header shows `BATCH B-24187 · ORDER SO-9931 · MACHINE JET-04`
  - Rail shows `Recipe · Teal 4C`, `B-24187`, and `{n} of {total} components weighed`
  - The counter reflects actual confirmed state, not a fixed number
- **Priority**: Must
- **Source**: FR-04 · prototype `.crumb`, `.rail-head`
- **Basis**: CONFIRMED

## 3 · Recipe Loading

### FR-05: Retrieve the recipe and component list
- **Description**: Selecting a batch retrieves its recipe and ordered component list from OrgaTEX. Recipes are **read-only** — WeighingMS never authors or modifies one (C-01, BR-04).
- **Acceptance Criteria**:
  - `GET /api/batches/:batchId/recipe` returns components in recipe sequence
  - Each component carries: id, name, code, colour, target quantity, unit, tolerance, assigned scale class, container, tare, lot, display max
  - B-24187 returns exactly five components in order: Remazol Brill. Blue RSPL → Remazol Red RB → Remazol Yellow RGB → Sodium Sulphate → Soda Ash
  - No endpoint exists that writes to a recipe
- **Priority**: Must
- **Source**: BR-04, FR-05 · prototype `components[]`
- **Basis**: ASSUMED (A-01)

### FR-06: Render the component rail with per-component state
- **Description**: Components render in sequence with colour swatch, name, code, scale, target quantity and a state of `done` / `active` / `pending`. `done` shows `✓ {actual}`, `active` shows `WEIGHING`, `pending` shows `PENDING`.
- **Acceptance Criteria**:
  - All five render in recipe sequence with correct swatch colours
  - Each displays `{target} {unit}` at the correct precision (FR-13)
  - State labels match exactly as above
  - Touching a `pending` component makes it active; touching a `done` component does nothing
- **Priority**: Must
- **Source**: FR-06 · prototype `renderComps()`, `select()`
- **Basis**: CONFIRMED

## 4 · Component Identification

### FR-07: Verify dyestuff identity before dispensing
- **Description**: The dyestuff being weighed is verified by barcode scan against the active recipe component before its weighing may be confirmed. A mismatch is refused and named.
- **Acceptance Criteria**:
  - Scanning the active component's code marks identity verified
  - Scanning any other code is refused, states which dyestuff was expected, and does not change the active component
  - Confirmation (FR-20) is unavailable while identity is unverified
  - The active component's code is displayed (`DYE-4471` for Yellow RGB)
- **Priority**: Must
- **Source**: BR-10, FR-09 · prototype `#w-meta`
- **Basis**: ASSUMED (A-10). **Fallback**: brief R-08 provides on-screen operator attestation where barcodes are absent — not built, recorded as a risk

## 5 · Dyestuff Lot

### FR-08: Capture the dyestuff lot
- **Description**: The supplier lot consumed is captured per component and recorded on the weighing record. It is displayed throughout dispensing.
- **Acceptance Criteria**:
  - Active component shows `LOT {lot_id}` (e.g. `LOT 2026-0387`)
  - The lot is persisted on the `WEIGHING_RECORD` at confirmation
  - Lots match the recipe seed: `2026-0341`, `2026-0298`, `2026-0387`, `2026-0112`, `2026-0155`
- **Priority**: Must
- **Source**: BR-11, FR-10 · prototype `lot` field
- **Basis**: ASSUMED (A-09). Prototype pin **Q28** — *"how are dyestuff lot numbers captured?"* — is explicitly unanswered; the station displays a lot supplied with the recipe rather than prompting for one

## 6 · Container

### FR-09: Identify the container
- **Description**: The container receiving the component is identified and recorded.
- **Acceptance Criteria**:
  - Active component shows `CONTAINER {container_id}` (e.g. `CONTAINER C-12`)
  - The container is persisted on the weighing record
  - Seeded containers: `C-09`, `C-11`, `C-12` (3 kg components), `D-03`, `D-05` (floor components)
- **Priority**: Must
- **Source**: FR-11, brief §9.2 `CONTAINER`
- **Basis**: UNRESOLVED — prototype pin **Q29**: *"does one container hold one component or a whole recipe, and how are containers identified?"* **Training position**: one container per component, identified from container master. Settle before production.

## 7 · Tare

### FR-10: Apply container tare
- **Description**: The container tare is applied so the displayed dispensed quantity is **net** — the tare is excluded from the dispensed quantity. Tare is displayed with the active component.
- **Acceptance Criteria**:
  - Active component shows `TARE {tare} {unit}` (e.g. `TARE 214 g`)
  - Displayed "Weighed now" is net of tare
  - Tare is persisted on the weighing record
  - Seeded tares: `214 g` (3 kg components), `1.850 kg` (floor components)
- **Priority**: Must
- **Source**: FR-11, brief §16 — *"Tare — weight of the empty container, **excluded from the dispensed quantity**"*
- **Basis**: CONFIRMED by brief. ⚠️ **Not demonstrated by the prototype** — the prototype displays tare but never subtracts it; `now` is treated as net already. The brief's definition governs.

### FR-11: Re-tare
- **Description**: `Re-tare` re-zeros the reading for the active component, discarding progress on it without leaving the component.
- **Acceptance Criteria**:
  - Pressing `Re-tare` (F2) sets the displayed weight to zero
  - Active component is unchanged; no record is written
  - Confirmation becomes unavailable (zero is outside tolerance)
- **Priority**: Must
- **Source**: FR-19 · prototype `btn-retare` → `reset()`
- **Basis**: CONFIRMED

## 8 · Scale Selection

### FR-12: Select the scale automatically
- **Description**: The system selects the scale for each component — **the smallest-capacity scale whose capacity is at least the component target**. The operator does not choose. The selected scale is displayed and labelled `automatic`.
- **Acceptance Criteria**:
  - Blue RSPL (1240.0 g), Red RB (386.0 g), Yellow RGB (94.0 g) → **3 kg precision**
  - Sodium Sulphate (24.000 kg), Soda Ash (9.600 kg) → **32 kg floor**
  - Switching the active component to Sodium Sulphate changes the badge to `32 kg floor` **and the displayed unit from `g` to `kg`**
  - Live weight is read from the selected scale only
  - Reselection is available to an authenticated supervisor (FR-27) and is audited
- **Priority**: Must
- **Source**: BR-05, FR-07, FR-08 · prototype `scale` field, `#w-scale`
- **Basis**: **DECIDED (D-04)**. The prototype hard-assigns a scale per component and contains **no selection rule**; A-06 assumes a rule exists but FCI has not supplied the threshold (pin **Q15**). "Smallest capacity that fits" reproduces the prototype's assignment exactly while inventing no threshold value. A single configurable threshold would also fit (any value in 1.24–9.6 kg) but requires inventing a number.

### FR-13: Unit and precision per component
- **Description**: Quantities display in the component's own unit at the unit's precision: **grams → 1 decimal place; kilograms → 3 decimal places**.
- **Acceptance Criteria**:
  - Yellow RGB shows `94.0 g`; Sodium Sulphate shows `24.000 kg`
  - Target, weighed-now, still-to-weigh, tolerance band and display max all use the same unit and precision
  - Unit labels update when the active component changes
- **Priority**: Must
- **Source**: prototype `dp()`, `fmt()`
- **Basis**: CONFIRMED

### FR-14: Block weighing on an out-of-calibration scale
- **Description**: Calibration status is held per scale. A scale whose `calibration_due_at` has passed cannot be used; progression is prevented and the reason shown. Bypass requires supervisor authentication and is audited.
- **Acceptance Criteria**:
  - A scale past its calibration date reports unusable
  - Selecting a component routed to that scale blocks progression with the reason shown
  - Supervisor bypass writes an `AUDIT_EVENT` of type `CAL_BYPASS`
- **Priority**: Should
- **Source**: BR-24, FR-12, AC-14
- **Basis**: ASSUMED (A-06). Not represented in the prototype at all — its status strip shows both scales simply `READY`

## 9 · Live Weight

### FR-15: Display live weight from the selected scale
- **Description**: The station displays weight streaming continuously from the selected scale, updating as the operator dispenses. The reading is annotated with the scale's stability flag; confirmation requires a settled reading.
- **Acceptance Criteria**:
  - `GET /api/scales/:scaleId/stream` delivers ≥10 readings/second
  - Displayed value lags the source by ≤200 ms (NFR-01)
  - Settling vs settled is distinguished (IR-11)
  - Stream disconnection is detected within 2 s and blocks confirmation (FR-24)
  - The UI holds no simulated weight generator — all values originate from the API
- **Priority**: Must
- **Source**: BR-06, FR-13, IR-10, IR-11 · prototype `#w-now`, `run()` simulation
- **Basis**: ASSUMED (A-05) — **severe if wrong.** Prototype pin **Q16**: *"can we read weight CONTINUOUSLY from the indicator, or only a stabilised final value? If only stabilised, this live readout and the progress bar are not buildable as drawn."* If A-05 falls, guided weighing is replaced by confirm-and-add and this requirement is redesigned, not patched.

## 10 · Target Quantity

### FR-16: Display the target
- **Description**: The component's target quantity is displayed as a dedicated readout and is snapshotted onto the weighing record at confirmation.
- **Acceptance Criteria**:
  - `Target` shows `{target} {unit}` at the correct precision
  - `target_qty` on the record is the value shown at weighing time, not a later lookup
- **Priority**: Must
- **Source**: FR-14 · prototype `#w-target`; brief §9.2 — *"Snapshotting target and tolerance onto the record is deliberate"*
- **Basis**: CONFIRMED

## 11 · Remaining Quantity

### FR-17: Display still-to-weigh
- **Description**: The station displays the quantity remaining to reach target, **floored at zero** — it never shows a negative remainder.
- **Acceptance Criteria**:
  - `Still to weigh` = `max(0, target − weighed_now)`
  - At 0 g dispensed against 94.0 g it reads `94.0 g`
  - Once weighed-now exceeds target it reads `0.0 g`, not a negative value
- **Priority**: Must
- **Source**: FR-14 · prototype `Math.max(0, k.target - now)`
- **Basis**: CONFIRMED

## 12 · Tolerance

### FR-18: Evaluate tolerance into zones
- **Description**: Live weight is classified into one of four zones against the component's absolute tolerance. The band is **inclusive at both ends**:

  | Zone | Condition |
  |---|---|
  | `over` | `weight > target + tol` (strictly greater) |
  | `ok` | `weight ≥ target − tol` (and not `over`) |
  | `near` | `weight ≥ target × 0.9` (and not `ok`) |
  | `under` | otherwise |

- **Acceptance Criteria** — Yellow RGB, target `94.0 g`, tol `±0.5 g`, band `93.5–94.5 g`:

  | Weight | Zone | Confirm |
  |---|---|---|
  | `93.4 g` | `near` | **refused** |
  | `93.5 g` | `ok` | **allowed** (lower bound inclusive) |
  | `94.0 g` | `ok` | allowed |
  | `94.5 g` | `ok` | **allowed** (upper bound inclusive) |
  | `94.6 g` | `over` | **refused** |

  - Boundaries are asserted as explicit test cases, not sampled ranges
  - All comparisons use decimal arithmetic (NFR-16)
  - The `near` threshold (90% of target) is a distinct zone driving its own visual treatment
- **Priority**: Must
- **Source**: BR-07, FR-16, FR-17, AC-04 · prototype `zone()`
- **Basis**: CONFIRMED — prototype's `zone()` matches the workbook's five boundary cases exactly

### FR-19: Display the tolerance band
- **Description**: Tolerance is displayed numerically and marked graphically on the progress bar, together with a status line whose text and colour reflect the current zone.
- **Acceptance Criteria**:
  - Caption reads `TOLERANCE ±{tol} {unit} ({min} – {max})` — e.g. `TOLERANCE ±0.5 g (93.5 – 94.5)`
  - Progress bar renders fill, a tolerance band overlay and a target line, positioned against the component's **display max** (see note)
  - Status line text by zone:
    - `over` → `OVER TOLERANCE — SURPLUS +{surplus} {unit}`
    - `ok` → `WITHIN TOLERANCE — PRESS OK TO CONFIRM`
    - otherwise → `DISPENSE — {remaining} {unit} REMAINING`
  - Bar, live cell and status line all carry the current zone for styling
- **Priority**: Must
- **Source**: FR-15, FR-16, FR-17 · prototype `paint()`, `#cap-band`, `#status`
- **Basis**: CONFIRMED

> **Display max is not scale capacity.** The prototype's per-component `max` (1600, 520, 125, 32, 14) is the progress bar's full-scale range — roughly 1.3 × target — **not** the capacity of the assigned scale (3 kg / 32 kg). Only Sodium Sulphate's `32` coincides with capacity. Wiring the bar to capacity would make the tolerance band invisibly narrow (±0.5 g on a 3000 g axis). Treated as recipe display data.

> **Tolerance values are data, not a formula.** Seeded tolerances — `6.0 g / 2.0 g / 0.5 g / 0.120 kg / 0.048 kg` — are all ≈0.5% of target, exactly 0.5% for the two kg components. That is suggestive of "0.5% rounded to scale resolution", but it is an **inference, not a stated rule**. Tolerance is served as an absolute per-component value, with `TOLERANCE_RULE` supporting `PERCENT`/`ABSOLUTE`/`BANDED` so A-07 can be corrected without reshaping the model.

## 13 · Confirmation

### FR-20: Permit confirmation only within tolerance
- **Description**: Confirmation is available only while the weight is in the `ok` zone, identity is verified, and the scale is connected and settled. Confirming writes an immutable weighing record.
- **Acceptance Criteria**:
  - `OK · Confirm` is disabled in `under`, `near` and `over` zones
  - It is disabled while identity is unverified (FR-07) or the scale is disconnected (FR-24)
  - It enables the moment the weight enters `ok` and disables again on leaving
  - Confirming records: actual weight, operator, component, lot, container, tare, scale, timestamp, and snapshotted target and tolerance bounds
  - The record cannot subsequently be updated (DR-02)
  - The confirmation is durable before the operator is told it succeeded (NFR-05)
- **Priority**: Must
- **Source**: BR-07, BR-11, FR-18, FR-25, AC-04, AC-07 · prototype `btn-ok.disabled = (z !== "ok")`
- **Basis**: CONFIRMED

### FR-21: Quit the active component
- **Description**: `Quit` abandons work on the active component, discarding the reading without writing a record, and logs the abandonment.
- **Acceptance Criteria**:
  - Pressing `Quit` (F4) zeroes the reading and writes no weighing record
  - An `AUDIT_EVENT` of type `ABANDON` is recorded
  - The batch remains selectable and resumable
- **Priority**: Must
- **Source**: FR-19, FR-36 · prototype `btn-quit` → `reset()`
- **Basis**: CONFIRMED behaviour; audit logging is ASSUMED (A-09)

## 14 · Overshoot

### FR-22: Detect over-dose and present the defined response
- **Description**: When the weight exceeds the tolerance maximum the station enters the `over` zone, refuses confirmation, quantifies the excess, and offers the recovery actions defined by the approved business rule.
- **Acceptance Criteria**:
  - Entering `over` refuses confirmation and displays the surplus panel
  - The surplus quantity is displayed
  - Recovery actions available: `Re-tare` (discard and re-weigh) and `Supervisor override`
  - No automatic recipe recalculation occurs **unless** the approved rule specifies it
  - The applied resolution is recorded with its authorising user and reason
- **Priority**: Must
- **Source**: BR-08, FR-20–24 · prototype `#surplus`, `btn-override`
- **Basis**: ⛔ **UNRESOLVED — deliberately not decided here.**

> **Two unreconciled definitions of "surplus".**
> - Prototype: `surplus = actual − target`. With Yellow RGB it displays `+2.4 g` against a `±0.5 g` tolerance.
> - Brief §16: *"Surplus — quantity dispensed above the **tolerance maximum**."* The same weight gives `+1.9 g`.
>
> **The prototype's compensation table is static HTML.** `Sodium Sulphate 24.000 → 24.624 kg`, `Soda Ash 9.600 → 9.850 kg` are hand-written markup; the JavaScript only toggles the panel's visibility. There is no algorithm to extract — only a proposal, which the mockup's own notes call *"deliberately a guess"* and *"the single most valuable moment in the demo."* Brief A-08 rates this **High** risk and names it *"the most likely misunderstanding in the document."*
>
> **Resolution is deferred to an explicit human decision at Workbook Step 24**, where options and their impact will be presented. Until then this requirement specifies only the behaviour common to every candidate rule: *over-tolerance refuses confirmation and offers a defined recovery action.* No compensation arithmetic is implemented on assumption.

### FR-23: Supervisor override of a tolerance failure
- **Description**: An authenticated supervisor may authorise confirmation of an out-of-tolerance weighing. Authorisation requires supervisor credentials and a mandatory recorded reason.
- **Acceptance Criteria**:
  - Requesting override prompts for supervisor authentication (FR-27)
  - A reason is mandatory; override cannot complete without one
  - On authorisation, the weighing is confirmed with `result = OVERRIDDEN`
  - An `OVERRIDE` record stores authorising user, reason and timestamp
  - An `AUDIT_EVENT` of type `OVERRIDE` is written
  - Rejecting the override returns the operator to discard-and-re-weigh
- **Priority**: Must
- **Source**: BR-07, BR-13, FR-23, FR-35, AC-06 · prototype pin **Q33**
- **Basis**: ASSUMED (A-08). ⚠️ **The prototype does not implement this** — `btn-override` only sets the status text to `OVERRIDE REQUESTED — AWAITING SUPERVISOR`. The behaviour is built from the brief, not from the prototype.

## 15 · Component Progression

### FR-24: Progress through components in sequence
- **Description**: On confirmation the component becomes `done` and the next `pending` component becomes active automatically. A component cannot be marked complete without a valid (or overridden) weight. `done` components cannot be re-selected.
- **Acceptance Criteria**:
  - Confirming sets the component `done` with its actual quantity
  - The next `pending` component in recipe sequence becomes active and the reading resets to zero
  - Scale and unit switch with the new component where applicable (FR-12)
  - Touching a `done` component does nothing
  - The `{n} of {total}` counter increments
  - With no `pending` components remaining, the batch completes (FR-25)
  - Demonstrable order: Blue RSPL → Red RB → Yellow RGB → Sodium Sulphate → Soda Ash
- **Priority**: Must
- **Source**: FR-06 · prototype `btn-ok` handler, `select()` guard
- **Basis**: CONFIRMED

## 16 · Batch Completion

### FR-25: Complete the batch
- **Description**: A batch completes only when every component is complete. Completion presents a summary and triggers write-back (FR-26) and ticket generation (FR-27).
- **Acceptance Criteria**:
  - Completion is impossible while any component is `pending` or `active`
  - The summary displays: components weighed `{n} of {total}`, all-within-tolerance yes/no, total dispensed, elapsed time, operator, and OrgaTEX write-back status with timestamp
  - Total dispensed is summed across mixed units (prototype: `35.322 kg` for the seeded actuals)
  - Batch status advances to `WEIGHED`
  - Actions offered: `Print ticket` (F1) and `Next batch` (F3)
- **Priority**: Must
- **Source**: FR-26, FR-27 · prototype view 3 (`#v-done`)
- **Basis**: CONFIRMED

## 17 · OrgaTEX Write-back

### FR-26: Post actual consumption to OrgaTEX
- **Description**: On batch completion, actual per-component consumption is posted back to OrgaTEX against the batch, and batch weighing status is updated. Posting is **idempotent**. This is the only data WeighingMS writes to OrgaTEX.
- **Acceptance Criteria**:
  - `POST /api/batches/:batchId/consumption` is issued on completion and returns `200`
  - The payload carries per-component actual quantities with unit, lot, operator, scale and timestamp
  - The UI shows `Written to OrgaTEX — CONFIRMED {time}`
  - Retrying the same posting does not create a second consumption record (IR-08)
  - The stored consumption record is retrievable and matches what was displayed
  - No endpoint modifies a recipe, a dyestuff, or any batch field other than weighing status and consumption
- **Priority**: Must
- **Source**: BR-12, FR-26, IR-05, IR-06, IR-08, AC-08 · prototype *"Actual consumption posted against the batch"*
- **Basis**: ASSUMED (A-02) — **severe if wrong.** Prototype pin **Q11**: *"does OrgaTEX accept actual-consumption updates from an external system?"* Unanswered. Confined behind the IR-07 adapter.

## 18 · Ticket Generation

### FR-27: Generate and print the weighing ticket
- **Description**: On completion a weighing ticket is generated and sent to the printer. A physical record accompanies the container to the dyeing machine. Layout is configuration, not code (NFR-14).
- **Acceptance Criteria**:
  - `POST /api/tickets` generates the ticket and returns its content
  - Ticket contains: title `FCI DYEING — WEIGHING TICKET`, `BATCH`, `ORDER`, `MACHINE`, `SHADE`, `DATE`, `OPER.`, a component table of name / target / actual with units, an all-within-tolerance line, a barcode, and the batch identifier
  - Values are the batch's real recorded data, not fixtures
  - A print preview is viewable
  - Reprint is permitted and **marked as a reprint**, writing an `AUDIT_EVENT` of type `REPRINT`
  - Changing ticket layout config alters output without code change
- **Priority**: Must
- **Source**: BR-15, FR-27, FR-28, IR-16, AC-10 · prototype `.ticket`
- **Basis**: ASSUMED (A-04). Prototype states outright: *"Label content is invented"* (pin **Q18**) — fields are reproduced for fidelity, not because FCI has specified them

## 19 · Operator Traceability

### FR-28: Authenticate the operator and authorise privileged actions
- **Description**: The operator is identified at session start by **badge scan followed by PIN entry**. Privileged actions — tolerance override, manual scale reselection, calibration bypass — require **separate supervisor authentication at the moment of the action** (step-up); the operator session is not elevated.
- **Acceptance Criteria**:
  - A session cannot start without a successful badge + PIN authentication
  - Every weighing record carries the authenticated `operator_id`
  - An operator-role credential cannot authorise a privileged action
  - Supervisor step-up is required per privileged action and does not replace the operator session
  - PINs are stored salted and hashed; no credential appears in any log (NFR-12)
  - Authentication succeeds with the network disconnected (FR-30)
  - Prototype operator `R. Karim` is displayed on the completion summary and ticket
- **Priority**: Must
- **Source**: BR-19, FR-34, FR-35, NFR-12 · prototype pin **Q37**
- **Basis**: **DECIDED (D-03, D-05)**. Mechanism was open under A-09 (brief Q28/Q37); badge + PIN chosen because it uses the brief's existing `OPERATOR.badge_id`, works with gloved hands (NFR-07), exercises the scanner integration, and lets supervisor step-up satisfy NFR-12 — which a badge alone, being a bearer token, cannot.

### FR-29: Record the full traceability set and audit trail
- **Description**: Every confirmed weighing is permanently recorded with the complete traceability set. Records are immutable. All privileged actions are audited. Any past batch can be reconstructed exactly as weighed.
- **Acceptance Criteria**:
  - Each record holds: component, lot, container, scale, target (snapshot), actual, unit, tolerance min/max (snapshot), result (`IN_TOLERANCE`/`COMPENSATED`/`OVERRIDDEN`), surplus, operator, confirmed-at
  - Records are immutable once confirmed; corrections are new records referencing the original (DR-02)
  - Tolerance and target are snapshots — later changes in OrgaTEX do not alter history (BR-14)
  - `AUDIT_EVENT` written for `OVERRIDE`, `SCALE_RESELECT`, `CAL_BYPASS`, `REPRINT`, `ABANDON`
  - History is retrievable by batch, date, operator or dyestuff
  - Audit records are exportable (NFR-13)
- **Priority**: Must
- **Source**: BR-11, BR-13, BR-14, FR-25, FR-29, FR-36, AC-07, DR-01, DR-02
- **Basis**: ASSUMED (A-09)

## 20 · Device and Integration Failure

### FR-30: Scale unavailable
- **Description**: Scale disconnection is detected within 2 seconds and blocks confirmation while disconnected. The station fails safe — it never substitutes a stale or inferred weight.
- **Acceptance Criteria**:
  - Disconnection is reflected in the status strip within 2 s
  - Confirmation is unavailable while disconnected
  - The last reading is visibly marked stale rather than presented as live
  - Reconnection restores streaming without restarting the session
- **Priority**: Must
- **Source**: IR-13, IR-18
- **Basis**: ASSUMED (A-05)

### FR-31: OrgaTEX unavailable — continue weighing, sync later
- **Description**: An OrgaTEX or network outage does not stop weighing already in progress. The station operates on locally cached recipe and master data, queues unsynchronised records, and transmits them automatically on reconnection without re-keying.
- **Acceptance Criteria**:
  - With OrgaTEX unreachable, a full batch can be weighed end to end (AC-09)
  - Confirmed weighings are queued as `SYNC_ENTRY` with status `PENDING`
  - Connection state and unsynchronised record count are displayed (FR-32)
  - On reconnection, queued entries transmit automatically and no record is duplicated or lost
  - Synchronisation failures are surfaced for manual attention, not silently retried forever
  - Cached OrgaTEX data is never treated as authoritative (DR-03)
- **Priority**: Must
- **Source**: BR-16–18, FR-30–33, NFR-03, AC-09 · prototype status strip `ORGATEX · LINKED 07:41`
- **Basis**: **DECIDED (D-02)** — in scope. Underlying A-03. Prototype pin **Q13** asks whether the station continues offline or stops; FCI has not answered. If "stop" is the answer, this requirement and the sync subsystem are removed as one unit.

### FR-32: Printer unavailable
- **Description**: A printer failure does not invalidate a completed batch. Weighing records and consumption write-back stand; the ticket is queued for reprint.
- **Acceptance Criteria**:
  - Printer unavailability is shown in the status strip
  - Batch completion and write-back still succeed
  - The ticket is retained and printable once the printer returns
  - The operator is told the ticket is pending, not that printing succeeded
- **Priority**: Must
- **Source**: IR-16, IR-18, BR-15
- **Basis**: ASSUMED (A-04)

### FR-33: Scanner unavailable
- **Description**: A scanner failure is reported and does not strand the operator — batch selection by touch remains available.
- **Acceptance Criteria**:
  - Scanner unavailability is shown in the status strip
  - Touch selection of a batch still works
  - Dyestuff identity verification (FR-07) is blocked, and the block states the scanner as the cause
- **Priority**: Must
- **Source**: IR-15, IR-18
- **Basis**: ASSUMED (A-10). Brief R-08's manual-attestation fallback is **not built** — recorded as a risk

### FR-34: Display peripheral and integration status continuously
- **Description**: The station continuously reports the status of both scales, the scanner, the printer and the OrgaTEX link, plus interface language and current time.
- **Acceptance Criteria**:
  - Status strip shows `SCALE 3 kg`, `SCALE 32 kg`, `SCANNER`, `PRINTER`, `ORGATEX` with per-device state
  - OrgaTEX shows its last-linked time
  - Status reflects real API/device state, not static markup
  - Language indicator and clock are displayed
- **Priority**: Must
- **Source**: IR-18 · prototype `.strip`
- **Basis**: CONFIRMED

### FR-35: Function-key operation
- **Description**: Primary actions are reachable from the 21-key terminal as well as the touchscreen: **F1** confirm / print ticket, **F2** re-tare, **F3** next batch, **F4** quit.
- **Acceptance Criteria**:
  - Each key performs the same action as its on-screen button
  - Keys respect the same enablement rules (F1 inert when confirmation is unavailable)
- **Priority**: Should
- **Source**: IR-17 · prototype `.fn` labels
- **Basis**: ASSUMED (A-10)

---

# Non-Functional Requirements

### Performance

| ID | Requirement | Metric | Target |
|---|---|---|---|
| NFR-01 | Weight display latency | Lag behind source reading | **≤ 200 ms** |
| IR-10 | Scale sampling rate | Readings per second per scale | **≥ 10 Hz** |
| NFR-02 | Batch selection responsiveness | Selection → recipe displayed (online) | **≤ 3 s** |

NFR-01's budget decomposes as: 100 ms sampling interval at 10 Hz + ~100 ms for transport, processing and render. This is what forces SSE over polling.

### Reliability & Availability

| ID | Requirement | Metric | Target |
|---|---|---|---|
| NFR-03 | Weighing available during OrgaTEX/network outage | Full batch weighable offline | **Yes** (AC-09) |
| NFR-04 | Station availability in production hours | Uptime | 99% (A-14 — FCI to confirm) |
| NFR-05 | Confirmed weighing survives power loss | Records lost on immediate power cut | **Zero** |
| NFR-06 | Interrupted session resumable | Resumes at the in-progress component | **Yes** |
| IR-13 | Scale disconnection detection | Time to detect | **≤ 2 s** |

### Data Integrity

| ID | Requirement | Standard | Notes |
|---|---|---|---|
| **NFR-16** | **Fixed-point decimal for all quantities** | **Floating point prohibited** | The single most consequential NFR. Enforced by branded type + lint rule + `TEXT` columns + no ORM — see `coding-standards.md` |
| DR-02 | Records immutable once confirmed | Corrections are new records referencing the original | No `UPDATE` path exists |
| DR-01 | Retention | ≥ 5 years (A-14) | Weighing records, compensations, overrides, audit |
| DR-03 | Cached OrgaTEX data never authoritative | Refreshed on schedule and on demand | Prevents C-01 violation |
| IR-08 | Consumption posting idempotent | Retry cannot double-post | Keyed by batch |

### Security

| ID | Requirement | Standard | Notes |
|---|---|---|---|
| NFR-12 | Privileged actions require authentication; credentials never shared between roles | Local auth, salted+hashed PINs, supervisor step-up | No cloud IdP — NFR-03 forbids a network dependency on login |
| NFR-13 | Audit records immutable and exportable | Append-only `AUDIT_EVENT` | |
| — | Secrets never logged | PINs, hashes, tokens excluded | `coding-standards.md` → Logging |

### Usability

| ID | Requirement | Metric | Target |
|---|---|---|---|
| NFR-07 | Gloved operation | Minimum touch target | **15 mm** |
| NFR-08 | Weight legibility | Readable at distance | **1.5 m** |
| NFR-09 | Trainability | Time to competence | One shift (A-14) |
| C-05 | Limited computer literacy assumed | Interface must not assume otherwise | |

### Maintainability & Localisation

| ID | Requirement | Notes |
|---|---|---|
| NFR-14 | Scale, tolerance, label and language configuration changeable **without redeployment** | File-based config loaded at runtime; no compiled constants |
| NFR-11 | All operator-facing text externalised for translation | Interface language English for this build (A-10, pin **Q35**) |
| IR-07 | All OrgaTEX interaction confined to one replaceable adapter | Extended to scale, scanner and printer so each fails independently |

### Capacity

| ID | Requirement | Notes |
|---|---|---|
| NFR-15 | Sustain FCI's daily batch and component volume | **Figures unknown — A-15.** Bounded physically by manual weighing time per batch; single-station deployment assumed sufficient |

### Environment

| ID | Requirement | Notes |
|---|---|---|
| NFR-10 | Hardware rated for dyehouse dust and humidity, IP54 minimum | A-14 — out of scope for this build; constrains the UI, not the code |

---

# Scope

## In scope

Batch queue · batch selection (scan + touch) · recipe retrieval · component identification · lot capture · container and tare · automatic scale selection · live guided weighing · target / remaining / tolerance display · tolerance enforcement · confirmation · over-dose detection and recovery · supervisor override · component progression · batch completion · OrgaTEX consumption write-back · ticket generation and printing · operator authentication and traceability · audit trail · offline operation with deferred synchronisation · device status and failure handling.

## In scope — training substitutes (DUMMY)

**The Dummy APIs are product components of this build, not test fixtures.** Workbook Rule 5 forbids hard-coding scenario data into the UI; the UI consumes these over HTTP exactly as it would the real systems. All sit behind the IR-07 adapter boundary.

| Dummy | Substitutes | Stands in for |
|---|---|---|
| Dummy OrgaTEX API | SETEX OrgaTEX MES | A-01, A-02 |
| Dummy Scale API | 3 kg precision + 32 kg floor indicators | A-05 |
| Dummy Scanner | Wireless barcode scanner | A-10 |
| Dummy Printer | Ticket printer | A-04 |

> **These are training contracts, not claims about the real interfaces.** No real external API contract is invented or implied. The brief's integration questions (§10, A-01/A-02/A-05) **remain unresolved**.

## Out of scope

Dispensing machinery or automated dyestuff kitchen (C-03) · automated container transport · dissolving stations, liquid dosing, bulk salt/soda systems · **recipe authoring or modification** (C-01) · **replacing or modifying any OrgaTEX functionality** (C-02) · laboratory colour matching or shade approval · procurement and supplier management · machine-side dyeing control.

## Deferred from the brief — explicitly not in this build

Named so their absence is a recorded decision, not an oversight:

| Brief requirement | Why deferred |
|---|---|
| BR-22 / FR — supervisor remote visibility | *Should* priority; A-11 single-station scope. Not in the prototype |
| BR-23 — period reporting on tolerance failures and overrides | *Should*; data is captured (FR-29) so reporting can be added without rework |
| FR-37 / NFR-11 — multi-language interface | Text externalised, but only English supplied (A-10, pin Q35) |
| Brief R-08 — manual attestation when barcodes absent | Fallback path; recorded as a risk under FR-33 |

---

# Constraints

## Technical

Project-wide standards are loaded by the Construction Agent from `memory-bank/standards/`. **Intent-specific only** below:

- **C-01** OrgaTEX owns recipes and scheduling; WeighingMS must not become a second source of truth
- **C-02** No modification to OrgaTEX
- **C-03** No connection to or control of dispensing machinery
- **C-04** Industrial dyehouse environment — dust, humidity, cleaning
- **C-05** Limited operator computer literacy must be assumed
- **C-06** Physical scale capacities bound what can be weighed (3 kg, 32 kg)
- **IR-07** All external-system access confined to replaceable adapters
- **Workbook Rule 5** Scenario data is never embedded in UI components

## Business

- The application must **reproduce the functional experience** of the supplied prototype
- Real external systems are **unavailable**; dummies are mandatory
- The product must be **demonstrable end-to-end**, not evidenced by screenshots (Workbook Rule 6)

---

# Assumptions

| ID | Assumption | Risk if Invalid | Mitigation |
|---|---|---|---|
| **A-01** | SETEX provides a documented REST API exposing batch queue, recipe, components, tolerances, dyestuff master | **Severe** — project premise fails, or §10.1 is rewritten | Dummy OrgaTEX; IR-07 adapter isolates the transport |
| **A-02** | OrgaTEX accepts external consumption postings against a batch | **Severe** — BO-04 unachievable | Dummy write-back; idempotent posting (IR-08) |
| **A-05** | Scales stream continuously ≥10 Hz with a stability flag | **Severe** — guided weighing redesigned as confirm-and-add | Dummy Scale API streams via SSE; fallback noted as risk R-02, not built |
| **A-08** | Surplus compensation = proportional recalculation of remaining components | **High** — *"most likely misunderstanding in the document"* | **Not assumed.** Deferred to human decision, Step 24 (FR-22) |
| **A-13** | Current process is paper-based, unguided, unrecorded | **High** for the business case | Outside our control; does not block this build |
| A-03 | Weighing continues through an outage and syncs afterwards | Moderate — if FCI prefers "stop", the sync subsystem is dropped | **Decided in scope (D-02)**; removable as one unit |
| A-04 | Ticket printer present; label content configurable by FCI | Low | Dummy Printer; layout externalised (NFR-14) |
| A-06 | Scale selection is rule-based on target quantity | Moderate — FCI must supply threshold and boundary behaviour | **Decided (D-04)** — smallest-capacity-that-fits; invents no threshold |
| A-07 | Tolerances per-component, percentage with absolute floor, from OrgaTEX | Moderate — banded or per-dyestuff reshapes the rule entity | `TOLERANCE_RULE` supports PERCENT/ABSOLUTE/BANDED; dummy serves absolute values matching the prototype |
| A-09 | Per-operator traceability; lots captured at weighing; long retention | Moderate | **Mechanism decided (D-05)**; lot capture remains open (pin Q28) |
| A-10 | Dyestuffs carry barcodes; English interface; 21-key terminal duplicates touch | Moderate — absent barcodes make verification manual | Dummy Scanner; R-08 fallback recorded, not built |
| A-11 | One station, one site, architected for several | Low for this build | `STATION` modelled as an entity |
| A-12 | Powder dyestuffs and dry auxiliaries only | Moderate | Out of scope per §5.2 |
| A-14 | Baselines, targets, environmental ratings set by FCI at BRD review | Low — placeholders by design | Left TBE rather than invented |
| A-15 | Daily volume within one station's throughput | Moderate | Single-station deployment |

---

# Unresolved Questions

| Question | Source | Owner | Resolve at | Status |
|---|---|---|---|---|
| **What does surplus compensation actually mean, and what happens when an over-dose cannot be compensated?** Two conflicting definitions of "surplus"; the prototype's table is static markup | A-08, pins **Q25/Q26**, brief §16 vs prototype | **Human (participant)** | **Workbook Step 24** | ⛔ Open — must not be chosen silently |
| Does one container hold one component or a whole recipe, and how are containers identified? | Pin **Q29** | FCI production | Before production | Open — training position: one per component (FR-09) |
| How are dyestuff lot numbers captured — prompted, scanned, or supplied with the recipe? | Pin **Q28**, A-09 | FCI production | Before production | Open — training position: supplied with recipe (FR-08) |
| What is the scale auto-selection threshold, and the behaviour at the boundary? | Pin **Q15**, A-06 | FCI production (D-05 dep.) | Before PRD | Closed for training by **D-04**; real rule still unknown |
| Can weight be read continuously, or only as a stabilised value? | Pin **Q16**, A-05 | FCI/SETEX (D-02 dep.) | Before PRD | Open — **severe**; determines whether FR-15 is buildable as drawn |
| How are tolerances defined — fixed percentage, per dyestuff, or per quantity band? Who sets them? | Pin **Q24**, A-07 | FCI production (D-05 dep.) | Before PRD | Open — served as absolute data; 0.5% pattern is inference only |
| What exactly can be read from, and written to, OrgaTEX? | Pins **Q6/Q10/Q11/Q13**, A-01/A-02 | FCI with SETEX (D-01 dep.) | Before PRD sign-off | Open — **blocking for production**, isolated by IR-07 here |
| Which printer, and what is printed on the ticket? | Pin **Q18**, A-04 | FCI | Before acceptance | Open — prototype states *"Label content is invented"* |
| Who may override a tolerance failure; must it be logged; does it need approval? | Pin **Q33** | FCI | Before acceptance | Partially closed — FR-23 requires supervisor auth + mandatory reason + audit |
| What language must the interface be in? | Pin **Q35**, A-10 | FCI | Before acceptance | Open — English for this build; text externalised |
| Baselines for BO-01, BO-03, BO-06 | A-14, D-07 | FCI | Before acceptance | Open — recorded TBE, not invented |
| Does FCI's terminology match brief §16? | Brief §16 warning | FCI | BRD review | Open — mitigated by using brief terms verbatim |

---

# Training-Only Dummy Behaviour

Behaviour that exists **because the real systems are unavailable**. None of it is a claim about any real interface. Contracts are finalised in the Dummy Integration bolt (Workbook Step 16).

## Dummy OrgaTEX API

| Behaviour | Training implementation |
|---|---|
| Batch queue | Serves the four seeded batches with statuses per D-06 |
| Batch detail & recipe | Serves B-24187's five components with the prototype's exact targets, tolerances, units, scales, lots, containers, tares and display maxima |
| Consumption write-back | Accepts and stores a consumption record; idempotent by batch; returns `200` |
| Status update | Advances batch status `RELEASED → WEIGHING → WEIGHED` |
| Failure injection | Can be made unreachable on demand to exercise FR-31 and Step 30 |

## Dummy Scale API

| Behaviour | Training implementation |
|---|---|
| Scale inventory | Two scales: 3 kg precision, 32 kg floor, with capacity, resolution and calibration dates |
| Weight stream | SSE at ≥10 Hz with a stability flag. Ramp profile eases as target approaches, mirroring the prototype's `step = max(target×0.004, remaining×0.055)` |
| Scenario control | Drives the reading to a chosen value so tolerance boundaries (93.4 / 93.5 / 94.0 / 94.5 / 94.6 g) are reproducible — replaces the prototype's *Simulate dispense* (`target + tol×0.4`) and *Simulate overshoot* (`target + tol×4.8`) |
| Tare | Accepts a tare command |
| Failure injection | Can disconnect on demand to exercise FR-30 |

## Dummy Scanner

| Behaviour | Training implementation |
|---|---|
| Barcode input | Accepts a submitted code as if scanned, for batch cards and dyestuff codes |
| Failure injection | Can report unavailable to exercise FR-33 |

## Dummy Printer

| Behaviour | Training implementation |
|---|---|
| Ticket print | Accepts a ticket, stores it, returns a printable preview |
| Reprint | Marks reprints as such |
| Failure injection | Can report unavailable to exercise FR-32 |

> **What the dummies do not do**: authenticate to anything, implement OAuth2/API-key flows (brief §10.1 assumes these — unverified), or model OPC-UA, direct-database or file-exchange transports. Should the real interface prove to be any of those, the IR-07 adapter is replaced and nothing above it changes.

---

# Decisions Taken

| ID | Decision | Rationale | Approved |
|---|---|---|---|
| D-01 | Reuse the prototype's CSS and design tokens verbatim; rewrite its JavaScript logic from approved requirements | Token reuse makes the Step 28 comparison meaningful; Step 20 forbids copying the original logic | 2026-12-18 |
| D-02 | Offline operation and deferred synchronisation **in scope** | Brief ranks BR-16–18 / FR-30–33 *Must* | 2026-12-18 |
| D-03 | Real login — local session auth with supervisor step-up | NFR-03/A-03 require offline weighing, ruling out any cloud IdP | 2026-12-18 |
| D-04 | Scale selection = **smallest-capacity scale whose capacity ≥ target** | Reproduces the prototype's assignment exactly while inventing no threshold value; the prototype contains no rule to extract | 2026-12-21 |
| D-05 | Operator credential = **badge scan + PIN**; supervisor step-up uses the same mechanism | Uses the brief's existing `OPERATOR.badge_id`; gloved-hands compatible (NFR-07); exercises the scanner; a badge alone is a bearer token and cannot satisfy NFR-12 for override | 2026-12-21 |
| D-06 | Selectable batch statuses = **`RELEASED` + `WEIGHING`**; others refused with reason shown | Enforces BR-03/FR-03 where the prototype contradicts it; keeps the demo path working and the rejection path demonstrable | 2026-12-21 |

---

# Requirement Quality Checklist

- [x] All requirements testable — each has binary acceptance criteria
- [x] Acceptance criteria are pass/fail, with exact values and strings where the prototype supplies them
- [x] NFRs carry specific metrics and targets, or are explicitly marked TBE against A-14
- [x] Dependencies identified — FR-20 depends on FR-07/FR-18/FR-30; FR-25 on FR-24; FR-26/FR-27 on FR-25
- [x] Constraints documented — intent-specific only, standards not duplicated
- [x] Assumptions stated with risk assessed and mitigation named
- [x] Confirmed / assumed / unresolved / dummy-only behaviour separated throughout
- [x] No real external API contract invented
