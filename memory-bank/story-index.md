# Global Story Index

## Overview

- **Total stories**: 62
- **Generated**: 62
- **Last updated**: 2026-12-21

Created at Workbook Step 11 from the 12 units approved at Checkpoint 3. All 35 functional requirements are
covered by at least one story. Three NFRs are deliberately unstoried — see *Coverage notes* below.

---

## Stories by Intent

### 001-assisted-dyestuff-weighing-station

#### 001-weighing-kernel — 5 stories

- [x] **001-exact-decimal-quantity** — every weight the station handles to be the exact number the scale reported — *Must* — ✅ GENERATED
  - `001-weighing-kernel/stories/001-exact-decimal-quantity.md`
  - Requirements: FR-13 NFR-16 (dominant constraint) DR-01
- [x] **002-unit-and-precision** — each component shown in its own unit at its own precision — *Must* — ✅ GENERATED
  - `001-weighing-kernel/stories/002-unit-and-precision.md`
  - Requirements: FR-13 NFR-16
- [x] **003-tolerance-zone-evaluation** — the station to judge whether the current weight is acceptable — *Must* — ✅ GENERATED
  - `001-weighing-kernel/stories/003-tolerance-zone-evaluation.md`
  - Requirements: FR-18 FR-20 (consumes this) BR-P2
- [x] **004-scale-selection-rule** — the station to pick the right scale for each component by itself — *Must* — ✅ GENERATED
  - `001-weighing-kernel/stories/004-scale-selection-rule.md`
  - Requirements: FR-12 D-04 A-06 (resolved)
- [x] **005-remaining-and-surplus** — to see how much is still to go while I pour, and how much I overshot if I go past — *Must* — ✅ GENERATED
  - `001-weighing-kernel/stories/005-remaining-and-surplus.md`
  - Requirements: FR-17 FR-22 (partial — the arithmetic only) BR-P4

#### 002-dummy-integrations — 5 stories

- [x] **001-dummy-orgatex-api** — a standalone Dummy OrgaTEX service serving batches, recipes and material masters over HTTP — *Must* — ✅ GENERATED
  - `002-dummy-integrations/stories/001-dummy-orgatex-api.md`
  - Requirements: IR-07 Lab Rule 5 (dummy integrations are real development artifacts) DR-03 C-02
- [x] **002-dummy-scale-api** — a Dummy Scale that streams a believable weight while "pouring", and accepts tare and zero commands — *Must* — ✅ GENERATED
  - `002-dummy-integrations/stories/002-dummy-scale-api.md`
  - Requirements: IR-07 IR-10 NFR-01 FR-15 FR-11 (command surface)
- [x] **003-dummy-scanner** — a Dummy Scanner that emits scan events on demand — *Must* — ✅ GENERATED
  - `002-dummy-integrations/stories/003-dummy-scanner.md`
  - Requirements: IR-07 FR-03 FR-07 FR-09 FR-28 FR-33
- [x] **004-dummy-printer** — a Dummy Printer that accepts a print payload and retains it for inspection — *Must* — ✅ GENERATED
  - `002-dummy-integrations/stories/004-dummy-printer.md`
  - Requirements: IR-07 FR-27 FR-32 NFR-14
- [x] **005-seed-scenario-and-fault-injection** — one loadable scenario containing batch B-24187 and its five components, plus switches to fault each device — *Must* — ✅ GENERATED
  - `002-dummy-integrations/stories/005-seed-scenario-and-fault-injection.md`
  - Requirements: FR-30 FR-31 FR-32 FR-33 NFR-06 Lab Rule 6 (demonstrable end-to-end)

#### 003-orgatex-integration — 5 stories

- [x] **001-read-batch-queue** — the station to fetch the current batch queue from OrgaTEX — *Must* — ✅ GENERATED
  - `003-orgatex-integration/stories/001-read-batch-queue.md`
  - Requirements: FR-01 IR-07 DR-03 C-01 C-02
- [x] **002-read-recipe-and-masters** — the station to fetch the recipe and material master data for the batch I selected — *Must* — ✅ GENERATED
  - `003-orgatex-integration/stories/002-read-recipe-and-masters.md`
  - Requirements: FR-05 IR-07 DR-03 NFR-16
- [x] **003-post-actual-consumption** — the actual dispensed quantities posted back to OrgaTEX when a batch completes — *Must* — ✅ GENERATED
  - `003-orgatex-integration/stories/003-post-actual-consumption.md`
  - Requirements: FR-26 C-02 DR-01 DR-02 NFR-13
- [x] **004-offline-sync-queue** — to keep weighing when OrgaTEX is down, with everything sent once it returns — *Must* — ✅ GENERATED
  - `003-orgatex-integration/stories/004-offline-sync-queue.md`
  - Requirements: FR-31 NFR-03 A-03 AC-09 DR-01
- [x] **005-integration-health** — to see at a glance whether the station is talking to OrgaTEX and how fresh its data is — *Must* — ✅ GENERATED
  - `003-orgatex-integration/stories/005-integration-health.md`
  - Requirements: FR-34 FR-31 DR-03 NFR-03

#### 004-scale-integration — 5 stories

- [x] **001-live-weight-stream** — the weight on screen to track what is physically on the scale as I pour — *Must* — ✅ GENERATED
  - `004-scale-integration/stories/001-live-weight-stream.md`
  - Requirements: FR-15 NFR-01 IR-10 IR-07
- [x] **002-tare-and-retare** — to zero the scale with the empty container on it, and re-zero if something goes wrong — *Must* — ✅ GENERATED
  - `004-scale-integration/stories/002-tare-and-retare.md`
  - Requirements: FR-11 FR-10 (consumes this) FR-15
- [x] **003-calibration-block** — weighing blocked on a scale whose calibration has lapsed — *Must* — ✅ GENERATED
  - `004-scale-integration/stories/003-calibration-block.md`
  - Requirements: FR-14 NFR-13 DR-01
- [x] **004-scale-capability-registry** — the station to know what each connected scale can do and route me to the right one — *Must* — ✅ GENERATED
  - `004-scale-integration/stories/004-scale-capability-registry.md`
  - Requirements: FR-12 FR-15 IR-07
- [x] **005-scale-unavailable** — the station to tell me plainly when the scale is not responding — *Must* — ✅ GENERATED
  - `004-scale-integration/stories/005-scale-unavailable.md`
  - Requirements: FR-30 FR-34 NFR-05

#### 005-scanner-integration — 3 stories

- [x] **001-scan-intake** — every scan to reach the station reliably — *Must* — ✅ GENERATED
  - `005-scanner-integration/stories/001-scan-intake.md`
  - Requirements: FR-03 FR-07 FR-09 FR-28 IR-07
- [x] **002-scan-classification** — the station to recognise what I just scanned and reject anything that does not belong — *Must* — ✅ GENERATED
  - `005-scanner-integration/stories/002-scan-classification.md`
  - Requirements: FR-07 FR-09 FR-03 FR-28
- [x] **003-scanner-unavailable** — a way to keep working when the scanner fails — *Must* — ✅ GENERATED
  - `005-scanner-integration/stories/003-scanner-unavailable.md`
  - Requirements: FR-33 FR-34 NFR-05 NFR-12

#### 006-operator-identity — 4 stories

- [x] **001-operator-login** — to identify myself at the station with my badge and PIN — *Must* — ✅ GENERATED
  - `006-operator-identity/stories/001-operator-login.md`
  - Requirements: FR-28 NFR-12 D-03 D-05 NFR-13
- [x] **002-session-persistence** — my session to survive a station restart and to end when I am done — *Must* — ✅ GENERATED
  - `006-operator-identity/stories/002-session-persistence.md`
  - Requirements: FR-28 NFR-06 NFR-12 NFR-13
- [x] **003-supervisor-step-up** — privileged actions to require my own credentials at the moment they are used — *Must* — ✅ GENERATED
  - `006-operator-identity/stories/003-supervisor-step-up.md`
  - Requirements: FR-23 FR-28 NFR-12 NFR-13 D-05
- [x] **004-role-authorisation** — each action in the station checked against the acting person's role — *Should* — ✅ GENERATED
  - `006-operator-identity/stories/004-role-authorisation.md`
  - Requirements: FR-28 NFR-12 NFR-13

#### 007-batch-management — 6 stories

- [x] **001-display-batch-queue** — to see the batches waiting for me with their current status — *Must* — ✅ GENERATED
  - `007-batch-management/stories/001-display-batch-queue.md`
  - Requirements: FR-01 D-06 DR-03
- [x] **002-batch-eligibility** — the station to refuse batches that have not been released — *Must* — ✅ GENERATED
  - `007-batch-management/stories/002-batch-eligibility.md`
  - Requirements: FR-02 BR-03 D-06 NFR-06
- [x] **003-select-batch-by-scan** — to start a batch by scanning its work card — *Must* — ✅ GENERATED
  - `007-batch-management/stories/003-select-batch-by-scan.md`
  - Requirements: FR-03 FR-02 NFR-07
- [x] **004-select-batch-by-touch** — to start a batch by touching its row in the queue — *Must* — ✅ GENERATED
  - `007-batch-management/stories/004-select-batch-by-touch.md`
  - Requirements: FR-03 FR-02 FR-33 NFR-07
- [x] **005-batch-context** — the batch I am working on named on screen at all times — *Must* — ✅ GENERATED
  - `007-batch-management/stories/005-batch-context.md`
  - Requirements: FR-04 NFR-08 NFR-06
- [x] **006-complete-batch** — the station to close the batch once every component is weighed and show me the summary — *Must* — ✅ GENERATED
  - `007-batch-management/stories/006-complete-batch.md`
  - Requirements: FR-25 FR-26 FR-27 DR-02 NFR-13

#### 008-recipe-and-materials — 5 stories

- [x] **001-load-recipe** — the component list for my batch loaded in the order I must weigh it — *Must* — ✅ GENERATED
  - `008-recipe-and-materials/stories/001-load-recipe.md`
  - Requirements: FR-05 FR-13 NFR-02 NFR-16 DR-03
- [x] **002-verify-dyestuff-identity** — the station to check the dyestuff I picked up is the one the recipe calls for — *Must* — ✅ GENERATED
  - `008-recipe-and-materials/stories/002-verify-dyestuff-identity.md`
  - Requirements: FR-07 NFR-13 BR-P5
- [x] **003-capture-lot** — the specific lot of each dyestuff recorded against the batch — *Must* — ✅ GENERATED
  - `008-recipe-and-materials/stories/003-capture-lot.md`
  - Requirements: FR-08 NFR-13 DR-01 DR-02
- [x] **004-identify-container** — the station to know which container I am weighing into — *Must* — ✅ GENERATED
  - `008-recipe-and-materials/stories/004-identify-container.md`
  - Requirements: FR-09 FR-10 NFR-13
- [x] **005-apply-tare** — the container's weight taken off before I start pouring — *Must* — ✅ GENERATED
  - `008-recipe-and-materials/stories/005-apply-tare.md`
  - Requirements: FR-10 FR-11 NFR-16 NFR-13

#### 009-weighing-session — 8 stories

- [x] **001-display-target** — the target quantity for the active component shown next to the live weight — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/001-display-target.md`
  - Requirements: FR-16 FR-13 NFR-08
- [x] **002-display-still-to-weigh** — to see how much is still to go as I pour — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/002-display-still-to-weigh.md`
  - Requirements: FR-17 NFR-01 BR-P4
- [x] **003-confirm-within-tolerance** — to confirm a component only when the weight is actually acceptable — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/003-confirm-within-tolerance.md`
  - Requirements: FR-20 FR-18 BR-P3 NFR-13
- [x] **004-record-confirmed-weighing** — each confirmed weighing stored permanently and unchangeably — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/004-record-confirmed-weighing.md`
  - Requirements: DR-01 DR-02 FR-29 NFR-13 NFR-16
- [x] **005-component-progression** — the station to move me to the next component automatically once one is confirmed — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/005-component-progression.md`
  - Requirements: FR-24 FR-06 NFR-06
- [x] **006-quit-active-component** — to abandon the component I am part-way through — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/006-quit-active-component.md`
  - Requirements: FR-21 DR-02 NFR-13
- [x] **007-over-dose-response** — a clear response when I pour past the tolerance limit — *Must* — ✅ GENERATED
  - `009-weighing-session/stories/007-over-dose-response.md`
  - Requirements: FR-22 FR-18 FR-20 A-08 BR-P6
- [x] **008-supervisor-override** — to authorise accepting a weighing that falls outside tolerance — *Should* — ✅ GENERATED
  - `009-weighing-session/stories/008-supervisor-override.md`
  - Requirements: FR-23 FR-20 NFR-12 NFR-13 DR-02

#### 010-audit-and-traceability — 3 stories

- [x] **001-append-audit-events** — every significant action at the station recorded in an append-only trail — *Must* — ✅ GENERATED
  - `010-audit-and-traceability/stories/001-append-audit-events.md`
  - Requirements: FR-29 NFR-13 DR-02
- [x] **002-assemble-traceability-set** — the complete traceability set for a batch in one place — *Must* — ✅ GENERATED
  - `010-audit-and-traceability/stories/002-assemble-traceability-set.md`
  - Requirements: FR-29 NFR-13 DR-01
- [x] **003-export-traceability** — to export a batch's traceability set — *Should* — ✅ GENERATED
  - `010-audit-and-traceability/stories/003-export-traceability.md`
  - Requirements: FR-29 NFR-13 NFR-11

#### 011-ticketing-and-printing — 4 stories

- [x] **001-assemble-ticket** — a ticket assembled from what I actually weighed — *Must* — ✅ GENERATED
  - `011-ticketing-and-printing/stories/001-assemble-ticket.md`
  - Requirements: FR-27 DR-02 NFR-16
- [x] **002-configurable-layout** — the ticket's fields, order and barcode defined in configuration — *Must* — ✅ GENERATED
  - `011-ticketing-and-printing/stories/002-configurable-layout.md`
  - Requirements: NFR-14 FR-27 NFR-11
- [x] **003-print-ticket** — to print the ticket when the batch is done — *Must* — ✅ GENERATED
  - `011-ticketing-and-printing/stories/003-print-ticket.md`
  - Requirements: FR-27 IR-07 NFR-14
- [x] **004-printer-unavailable** — a failed printer to be an inconvenience rather than a stoppage — *Must* — ✅ GENERATED
  - `011-ticketing-and-printing/stories/004-printer-unavailable.md`
  - Requirements: FR-32 FR-34 NFR-05

#### 012-station-ui — 9 stories

- [x] **001-station-shell** — a consistent frame around every screen showing my batch and my name — *Must* — ✅ GENERATED
  - `012-station-ui/stories/001-station-shell.md`
  - Requirements: FR-04 FR-28 NFR-07 NFR-08 D-01
- [x] **002-status-strip** — the health of every device and link shown continuously — *Must* — ✅ GENERATED
  - `012-station-ui/stories/002-status-strip.md`
  - Requirements: FR-34 FR-30 FR-31 FR-32 FR-33 DR-03
- [x] **003-login-screen** — to log in at the station with gloves on — *Must* — ✅ GENERATED
  - `012-station-ui/stories/003-login-screen.md`
  - Requirements: FR-28 NFR-07 NFR-12 D-05
- [x] **004-batch-queue-view** — view 1 to show the batch queue and let me start a job — *Must* — ✅ GENERATED
  - `012-station-ui/stories/004-batch-queue-view.md`
  - Requirements: FR-01 FR-02 FR-03 NFR-07
- [x] **005-component-rail** — the whole component list visible with my progress through it — *Must* — ✅ GENERATED
  - `012-station-ui/stories/005-component-rail.md`
  - Requirements: FR-06 FR-24 NFR-08
- [x] **006-weigh-readout** — the live weight, target and still-to-weigh large and updating as I pour — *Must* — ✅ GENERATED
  - `012-station-ui/stories/006-weigh-readout.md`
  - Requirements: FR-15 FR-16 FR-17 NFR-01 NFR-08 IR-10
- [x] **007-tolerance-band** — the acceptable range drawn on the progress bar — *Must* — ✅ GENERATED
  - `012-station-ui/stories/007-tolerance-band.md`
  - Requirements: FR-19 FR-18 NFR-08
- [x] **008-completion-view** — a summary of the finished batch with its ticket — *Must* — ✅ GENERATED
  - `012-station-ui/stories/008-completion-view.md`
  - Requirements: FR-25 FR-27 FR-32 FR-26
- [x] **009-function-keys-and-touch** — the main actions on physical function keys and on targets I can hit with gloves — *Must* — ✅ GENERATED
  - `012-station-ui/stories/009-function-keys-and-touch.md`
  - Requirements: FR-35 NFR-07 NFR-09

---

## Stories by Unit

| Unit | Stories | Must | Should | Wave |
|---|---|---|---|---|
| `001-weighing-kernel` | 5 | 5 | 0 | 1 |
| `002-dummy-integrations` | 5 | 5 | 0 | 1 |
| `003-orgatex-integration` | 5 | 5 | 0 | 2 |
| `004-scale-integration` | 5 | 5 | 0 | 2 |
| `005-scanner-integration` | 3 | 3 | 0 | 2 |
| `006-operator-identity` | 4 | 3 | 1 | 3 |
| `007-batch-management` | 6 | 6 | 0 | 3 |
| `008-recipe-and-materials` | 5 | 5 | 0 | 3 |
| `009-weighing-session` | 8 | 7 | 1 | 4 |
| `010-audit-and-traceability` | 3 | 2 | 1 | 1 |
| `011-ticketing-and-printing` | 4 | 4 | 0 | 5 |
| `012-station-ui` | 9 | 9 | 0 | 5 |
| **Total** | **62** | **59** | **3** | |

---

## Stories by Status

- **Planned**: 0
- **Generated**: 62
- **In Progress**: 0
- **Completed**: 0

---

## Coverage notes

### Functional requirements

**35 of 35 covered.** Every FR-01…FR-35 is referenced by at least one story, verified mechanically.

### Non-functional requirements

**13 of 16 carried into stories.** The three exceptions are deliberate, not gaps:

| NFR | Why it has no story |
|---|---|
| NFR-04 — 99% uptime | A deployment and operations property. Nothing in Construction can implement or test it; it belongs to Operations. Still unconfirmed by FCI (A-14) |
| NFR-10 — IP54-rated hardware | A hardware procurement constraint. It shapes the UI (gloved targets, 1.5 m legibility — both storied via NFR-07/NFR-08) but there is no code to write |
| NFR-15 — daily batch volume | **Figures unknown (A-15).** Writing acceptance criteria against an unknown number would be inventing a requirement — Lab Rule 2 |

A fourth, **NFR-02 (≤3 s batch selection)**, was missing from the first draft and was caught by the mechanical
coverage check. It is now an acceptance criterion and a measured test in `008-recipe-and-materials/001-load-recipe`.

### Open items carried into Construction

Three decisions remain open. Each is named in the story that needs it, so none can be built on a quiet
assumption:

| Open item | Story holding it | Needed by |
|---|---|---|
| Scanner failure vs badge-only login — a dead scanner locks out every operator | `005-scanner-integration/003-scanner-unavailable`, also blocking `012-station-ui/003-login-screen` | **Before Wave 2** |
| Surplus arithmetic + A-08 compensation policy | `009-weighing-session/007-over-dose-response` | Workbook Step 24 |
| Ticket barcode payload and symbology | `011-ticketing-and-printing/002-configurable-layout` | Step 27 — mitigated: the payload is configuration, so it does not block |

---

## UI/UX coverage

The Workbook requires that the stories *collectively deliver the complete supplied WeighingMS UI/UX*.
Mapping each prototype screen to the stories that build it:

| Prototype element | Stories |
|---|---|
| Persistent shell — top bar, batch context, operator chip | `012/001` |
| Status strip | `012/002`, plus health stories in `003`, `004`, `005`, `011` |
| Login *(not in the prototype — new)* | `012/003`, `006/001` |
| **View 1** — scan prompt, batch queue, refusal messaging | `012/004`, `007/001`–`007/004` |
| **View 2** — component rail | `012/005`, `008/001`, `009/005` |
| **View 2** — three-cell readout, live weight | `012/006`, `004/001`, `009/001`, `009/002` |
| **View 2** — progress bar with tolerance band | `012/007`, `001/003` |
| **View 2** — status line and confirm gating | `009/003` |
| **View 2** — surplus panel | `009/007` |
| **View 2** — action row, re-tare, quit, override | `004/002`, `009/006`, `009/008` |
| **View 2** — function keys *(labels only in the prototype)* | `012/009` |
| **View 3** — completion summary, ticket preview, print, next batch | `012/008`, `011/001`–`011/004`, `007/006` |

Three prototype elements are **excluded by design** — the screen switcher, simulate buttons, notes, question
pins and footer are demo harness, not product (classified at Step 8).

---

## Rule 5 guard

No story permits scenario data in a UI component. Seed values live only in
`002-dummy-integrations/005-seed-scenario-and-fault-injection` and reach the UI over HTTP. Three stories
carry an explicit test for this:

- `002/001` — a repository-wide check that no seed value appears in station source
- `012/004` — the batch queue renders from the API, evidenced by `STEP-19-network.png`
- `012/008` — the completion total is **computed**, not the prototype's `35.322 kg` literal (which is
  arithmetically correct for the seed data, and therefore undetectable by eye if hard-coded)

