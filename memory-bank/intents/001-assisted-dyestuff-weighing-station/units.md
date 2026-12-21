---
intent: 001-assisted-dyestuff-weighing-station
phase: inception
status: approved
created: 2026-12-21T08:52:15Z
updated: 2026-12-21T09:45:39Z
---

# Assisted Dyestuff Weighing Station — Unit Decomposition

> **Units approved at Checkpoint 3 — 2026-12-21T09:45:39Z** (`APPROVE UNITS`).
> The 12 units, their boundaries, the 35/35 requirement mapping and the five-wave execution order are the
> agreed basis for Stories and Bolts. Changes from here on are **scope changes** and must be logged in
> `inception-log.md`.

Derived from the approved Intent, Requirements (FR-01…FR-35 / NFR-01…NFR-16), System Context and
`ui-analysis.md`. Project type is **`full-stack-web`**, so per `catalog.yaml` the backend decomposes
**domain-driven** (default `ddd-construction-bolt`) and one **feature-based** frontend unit is created
(`simple-construction-bolt`).

## How these units were chosen

The Workbook warns: *"Do not create Units simply because there are three screens."* Two decisions follow
from that, and they shape everything below.

**1 · Units follow reasons-to-change, not screens.** The three prototype views cut across the units rather
than defining them. The *Weigh* screen alone touches the kernel (tolerance), scale integration (stream),
recipe and materials (identity, lot, tare), the weighing session (progression, confirmation, override),
identity (step-up) and audit. One screen, six units. Conversely `station-ui` is **one** unit covering all
three views, because views are not independently developable — they share tokens, shell, routing and the
status strip.

**2 · The FR-to-unit rule.** The `units` skill says a frontend unit takes *"all user-facing FRs."* Applied
literally to this product, that would move the batch queue, live weight, target, tolerance band and
confirmation into the UI unit and leave the backend hollow — because in a weighing terminal almost every
requirement is user-facing. **So each FR is assigned to the unit that owns its *rule*, and the UI unit takes
only the FRs whose substance genuinely is presentation or interaction** (FR-06, FR-19, FR-34, FR-35). Where a
second unit contributes to the same requirement, the mapping table names it. This keeps the checkpoint
question *"Is the Weighing Station treated as more than a screen?"* answerable with a yes.

---

## Units Overview

Twelve units. The numeric prefix is also the build order.

### Unit 001: `weighing-kernel`

**Description**: Pure domain kernel for quantities and tolerance. The `Quantity` branded decimal type, unit
conversion (g ⇄ kg), per-unit display precision, tolerance evaluation into zones, scale-selection rule
(D-04), and surplus arithmetic once Step 24 settles it. No I/O, no persistence, no HTTP.

**Deliverables**: `Quantity` type + guards · `tolerance.ts` (`under`/`near`/`ok`/`over`) · `units.ts`
conversion · `scaleSelection.ts` · the ESLint `no-restricted-syntax` rule forbidding float arithmetic on
quantities.

**Dependencies**: Depends on: *none*. Depended by: 003, 004, 007, 008, 009, 012.

**Why a separate unit**: It is the single highest-consequence correctness surface in the product (NFR-16),
it is the direct target of the Workbook Step 22 boundary cases, `coding-standards.md` demands 100% coverage
on it, and it has **zero dependencies** — so it can be built and proven before anything else exists. Folding
it into the weighing session would bury the tolerance comparison inside orchestration code and make the
boundary cases integration tests instead of unit tests.

**Estimated Complexity**: S (small surface, high rigour)

---

### Unit 002: `dummy-integrations`

**Description**: The four training substitutes as runnable services: **Dummy OrgaTEX API**, **Dummy Scale
API**, **Dummy Scanner**, **Dummy Printer**. Seeded with the B-24187 / SO-9931 / JET-04 / Teal 4C scenario
and its five components. Includes the scenario-control surface used to drive demos (normal dispense,
overshoot, device fault, OrgaTEX offline).

**Deliverables**: the nine endpoints of Workbook Steps 16–18 · seed data set · weight-stream generator
reproducing the prototype's pour ramp · fault injection · health endpoints.

**Dependencies**: Depends on: *none* (deliberately — see note). Depended by: 003, 004, 005, 011 at runtime.

**Why a separate unit**: Lab Rule 5 — these are **product components, not test fixtures**, and no scenario
data may be embedded in a UI component. They share one seed data set, one scenario-control surface and one
deployment as a training harness, so they are one unit with four bolts rather than four units. They are kept
free of a dependency on 001 so that a kernel bug cannot be masked by a dummy that shares its arithmetic — the
dummies serve quantities as plain decimal strings.

**Note**: This is the **only unit with no assigned FR**. Its justification is Lab Rule 5, Workbook Steps
16–18 and the *training substitutes* section of `requirements.md` — not a functional requirement. Flagged
rather than papered over.

**Estimated Complexity**: M

---

### Unit 003: `orgatex-integration`

**Description**: The sole gateway to OrgaTEX (**IR-07**). Fetches the batch queue, recipe, dyestuff master
and tolerance rules into a clearly-separated read-only cache (DR-03); posts actual consumption and weighing
status idempotently (IR-05, IR-06); owns the `SYNC_ENTRY` queue and the offline/deferred-sync behaviour
(D-02).

**Deliverables**: OrgaTEX adapter · cache tables + refresh · `SYNC_ENTRY` queue with retry · idempotent
consumption posting · link-health reporting.

**Dependencies**: Depends on: 001, 010, 002 *(runtime)*. Depended by: 007, 008, 009, 012.

**Why a separate unit**: IR-07 requires all OrgaTEX interaction behind one replaceable adapter, and no
interface document exists (pin Q6, *"blocking"*). This unit absorbs that uncertainty: when the real
interface arrives, exactly one unit changes. Its reason to change — the vendor's wire format — is shared with
nothing else.

**Estimated Complexity**: L

---

### Unit 004: `scale-integration`

**Description**: Both scales as device sessions. Weight streaming at ≥10 Hz within the ≤200 ms budget
(NFR-01, IR-10), stability signalling, tare and re-tare commands, calibration state, capacity/resolution
registry, and the hard-stop behaviour on scale failure.

**Deliverables**: scale adapter · SSE weight stream · tare/zero/select commands · calibration record and
block · capacity registry feeding the D-04 rule · device health.

**Dependencies**: Depends on: 001, 002 *(runtime)*. Depended by: 009, 012.

**Why a separate unit**: It is the only real-time surface in the product and carries the tightest NFR
(≤200 ms at ≥10 Hz). It also absorbs the still-live assumption **P-A1** — whether weight is readable
continuously or only as a stabilised value (pin Q16). Keeping that behind one unit is what makes being wrong
cost one adapter rather than the UI. Grouping it with the scanner and printer would put a 10 Hz stream next
to a fire-and-forget print job under one owner.

**Estimated Complexity**: L

---

### Unit 005: `scanner-integration`

**Description**: Barcode input. Decodes a raw symbol, classifies it (batch card / operator badge / container
/ dyestuff lot), returns a typed identifier, and reports scanner health and unavailability.

**Deliverables**: scanner adapter · symbol classification · typed identifier contract · unrecognised-symbol
rejection with reason · health.

**Dependencies**: Depends on: 002 *(runtime)*. Depended by: 006, 007, 008.

**Why a separate unit**: It is one input device feeding **four** different consumers (batch selection, lot
capture, container identity, operator login), so it cannot sit inside any one of them. The prototype has no
scanner handler at all (Finding 2.1), so there is nothing to port — this is a first implementation. It also
owns the failure boundary that produced the open item in §7 of the System Context: if scanner failure
degrades to manual selection but login needs a badge scan, a dead scanner locks every operator out.

**Estimated Complexity**: S

---

### Unit 006: `operator-identity`

**Description**: Who is at the station and what they may do. Badge + PIN authentication (D-05), local
session management (no cloud IdP — NFR-03 forbids it), role model, and **supervisor step-up** on the
operator's session for privileged actions.

**Deliverables**: operator + credential model (salted, hashed) · login/logout · session persistence across
power loss · step-up authorisation flow · authority checks for FR-23.

**Dependencies**: Depends on: 005, 010. Depended by: 009, 012.

**Why a separate unit**: Security-sensitive with its own data ownership (operator and credentials are
WeighingMS-mastered), and it is the authority source consumed by the override path. Credentials must never
be logged (NFR-12, `coding-standards.md`) — a constraint far easier to hold inside one small unit with a
reviewed surface than scattered across the session unit.

**Estimated Complexity**: M

---

### Unit 007: `batch-management`

**Description**: Which batch is being weighed. Queue presentation data and ordering, **selection
eligibility** (`RELEASED` + `WEIGHING` only, per D-06), batch context, batch weighing lifecycle, completion,
and resumption of an interrupted session (NFR-06).

**Deliverables**: batch aggregate + status model · eligibility rule with refusal reasons · selection by scan
or touch · batch context projection · completion transition · resume-on-restart.

**Dependencies**: Depends on: 001, 003, 005, 010. Depended by: 008, 009, 012.

**Why a separate unit**: Batch *lifecycle* is WeighingMS domain; batch *retrieval* is OrgaTEX integration.
They change for different reasons — one when FCI changes its release policy, the other when the vendor
changes its API. This unit is also where the prototype is explicitly **rejected**: it allows `QUEUED` batches
to appear selectable, which BR-03/FR-03 forbid (Q-P6).

**Estimated Complexity**: M

---

### Unit 008: `recipe-and-materials`

**Description**: What is being weighed. Recipe and ordered component list, per-component target, unit and
tolerance as data, dyestuff master and identity verification, dyestuff lot capture, container identity, and
container tare.

**Deliverables**: recipe + component model (quantities as decimal strings end-to-end) · dyestuff identity
check before dispensing · lot capture · container registry (WeighingMS-mastered) · tare resolution.

**Dependencies**: Depends on: 001, 003, 005, 007. Depended by: 009, 012.

**Why a separate unit**: Material identity and traceability is a distinct capability with **split ownership**
— dyestuff master is an OrgaTEX cache, container master is WeighingMS-mastered, lot may be either. That
ownership split is a real modelling concern that does not belong inside batch lifecycle. It is also the unit
that carries the tolerance *values* (data), separate from the tolerance *rule* (unit 001).

**Estimated Complexity**: M

---

### Unit 009: `weighing-session`

**Description**: **The weighing station as a domain, not a screen.** The session aggregate for one batch:
component progression, target and remaining computation, server-side confirmation gating, immutability of
confirmed records (DR-02), quit semantics, the over-dose response, and supervisor override application.

**Deliverables**: weighing session aggregate · `WEIGHING_RECORD` (append-only, no `UPDATE` path) ·
progression rule *(first still-pending component in recipe order — BR-P4)* · confirm endpoint that
**re-evaluates tolerance server-side** · override application · over-dose response once Step 24 decides.

**Dependencies**: Depends on: 001, 004, 006, 007, 008, 010. Depended by: 011, 012.

**Why a separate unit**: This is the product. It holds seven FRs and the two rules that must not live in the
browser: *a disabled button is an affordance, not a rule* (Finding 8.1), and *a confirmed record is
immutable* (DR-02). It is deliberately the most-dependent unit — it orchestrates; it does not re-implement.
Its separation from 001 is what keeps the tolerance comparison unit-testable.

**Estimated Complexity**: XL

---

### Unit 010: `audit-and-traceability`

**Description**: Append-only record of everything that must be provable: confirmations, overrides,
compensations, logins, sync events. Retention ≥ 5 years (DR-01), immutable, exportable (NFR-13).

**Deliverables**: `AUDIT_EVENT` append-only store · write API for all units · immutability enforced in the
data layer · export · retention policy.

**Dependencies**: Depends on: *none*. Depended by: 003, 006, 007, 009.

**Why a separate unit**: It is a **sink with no dependencies**, which makes it buildable first and
independently provable. More importantly, cross-cutting audit that is owned by "whoever writes to it first"
is exactly the thing that rots: immutability and retention need one owner enforcing them in the data layer,
not caller discipline.

**Estimated Complexity**: S

---

### Unit 011: `ticketing-and-printing`

**Description**: The physical record that accompanies the container to the machine. Ticket content assembly
from a completed session, **layout as configuration** (NFR-14), print dispatch, and the reprint queue for
when the printer is down.

**Deliverables**: ticket model · configurable layout (no compiled constants) · printer adapter · reprint
queue · barcode payload *(content undecided — open item)*.

**Dependencies**: Depends on: 009, 002 *(runtime)*. Depended by: 012.

**Why a separate unit**: Printing is explicitly **off the critical path** — a confirmed record and the
OrgaTEX write-back both complete whether or not the printer works (FR-32). Encoding that independence
structurally prevents a printer fault from ever blocking a weighing. Layout being configuration rather than
code (NFR-14) also gives it a different change cadence from everything else.

**Estimated Complexity**: S

---

### Unit 012: `station-ui`

**Description**: The operator terminal. All three views (select batch · weigh · confirm & print), the
persistent shell (top bar, status strip), the component rail, the live readout and tolerance band, and
function-key operation. Reuses the prototype's CSS and design tokens verbatim per **D-01**; the JavaScript
logic is rewritten from approved requirements, never copied.

**Deliverables**: three views · shell + status strip · component rail with per-component state · progress bar
with tolerance band and its own axis parameter *(not scale capacity — Finding 10.5)* · SSE weight
consumption · F1–F4 key bindings · ≥15 mm touch targets (NFR-07).

**Dependencies**: Depends on: **all backend units** (001, 003–011). Depended by: *none*.

**Why a separate unit**: Per `catalog.yaml`, `full-stack-web` creates exactly one feature-based frontend
unit. All three views share the shell, tokens, routing and status strip, so they are not independently
developable. It holds **no business rule** — boundary B5.

**Unit type**: `frontend` · **Default bolt type**: `simple-construction-bolt`

**Estimated Complexity**: L

---

## Requirement-to-Unit Mapping

Every FR is assigned to **exactly one** owning unit. *Contributing* units are named where a second unit
supplies part of the same requirement, so the split is visible rather than hidden.

| FR | Requirement | Owning unit | Contributing |
|---|---|---|---|
| FR-01 | Display the OrgaTEX batch queue | `007-batch-management` | 003, 012 |
| FR-02 | Reject selection of a batch not released | `007-batch-management` | — |
| FR-03 | Select a batch by scan or touch | `007-batch-management` | 005, 012 |
| FR-04 | Display batch context | `007-batch-management` | 012 |
| FR-05 | Retrieve the recipe and component list | `008-recipe-and-materials` | 003 |
| FR-06 | Render the component rail with per-component state | `012-station-ui` | 008, 009 |
| FR-07 | Verify dyestuff identity before dispensing | `008-recipe-and-materials` | 005 |
| FR-08 | Capture the dyestuff lot | `008-recipe-and-materials` | 005 |
| FR-09 | Identify the container | `008-recipe-and-materials` | 005 |
| FR-10 | Apply container tare | `008-recipe-and-materials` | 004 |
| FR-11 | Re-tare | `004-scale-integration` | 009 |
| FR-12 | Select the scale automatically | `001-weighing-kernel` | 004 *(capacity registry)* |
| FR-13 | Unit and precision per component | `001-weighing-kernel` | 012 |
| FR-14 | Block weighing on an out-of-calibration scale | `004-scale-integration` | 009 |
| FR-15 | Display live weight from the selected scale | `004-scale-integration` | 012 *(renders)* |
| FR-16 | Display the target | `009-weighing-session` | 012 |
| FR-17 | Display still-to-weigh | `009-weighing-session` | 001, 012 |
| FR-18 | Evaluate tolerance into zones | `001-weighing-kernel` | — |
| FR-19 | Display the tolerance band | `012-station-ui` | 001 |
| FR-20 | Permit confirmation only within tolerance | `009-weighing-session` | 001, 012 |
| FR-21 | Quit the active component | `009-weighing-session` | 012 |
| FR-22 | Detect over-dose and present the defined response | `009-weighing-session` | 001 *(arithmetic)* |
| FR-23 | Supervisor override of a tolerance failure | `009-weighing-session` | 006, 010 |
| FR-24 | Progress through components in sequence | `009-weighing-session` | 008 |
| FR-25 | Complete the batch | `007-batch-management` | 009 |
| FR-26 | Post actual consumption to OrgaTEX | `003-orgatex-integration` | 009 |
| FR-27 | Generate and print the weighing ticket | `011-ticketing-and-printing` | 009 |
| FR-28 | Authenticate the operator and authorise privileged actions | `006-operator-identity` | 005, 010 |
| FR-29 | Record the full traceability set and audit trail | `010-audit-and-traceability` | all writers |
| FR-30 | Scale unavailable | `004-scale-integration` | 012 |
| FR-31 | OrgaTEX unavailable — continue weighing, sync later | `003-orgatex-integration` | 007, 009 |
| FR-32 | Printer unavailable | `011-ticketing-and-printing` | 012 |
| FR-33 | Scanner unavailable | `005-scanner-integration` | 006 *(lockout risk)* |
| FR-34 | Display peripheral and integration status continuously | `012-station-ui` | 003, 004, 005, 011 |
| FR-35 | Function-key operation | `012-station-ui` | — |

**Coverage**: 35 of 35 assigned. Per-unit counts — 001: 3 · 003: 2 · 004: 4 · 005: 1 · 006: 1 · 007: 5 ·
008: 5 · 009: 7 · 010: 1 · 011: 2 · 012: 4 · **002: 0** *(justified above)*.

---

## Unit Dependency Graph

Arrows point **from a dependency to its dependent** — i.e. in build order. Dashed arrows are runtime-only
(an adapter calling its dummy), not compile-time dependencies.

```mermaid
graph TD
    classDef wave1 fill:#1f4fa8,stroke:#0d2a5c,color:#fff
    classDef wave2 fill:#2a7d6f,stroke:#14453d,color:#fff
    classDef wave3 fill:#a06a12,stroke:#5c3c09,color:#fff
    classDef wave4 fill:#b8253a,stroke:#6b1522,color:#fff
    classDef wave5 fill:#5b4b8a,stroke:#332a4f,color:#fff

    U001["001 · weighing-kernel<br/><i>Quantity, tolerance, D-04</i>"]
    U002["002 · dummy-integrations<br/><i>OrgaTEX · Scale · Scanner · Printer</i>"]
    U010["010 · audit-and-traceability<br/><i>append-only sink</i>"]

    U003["003 · orgatex-integration"]
    U004["004 · scale-integration"]
    U005["005 · scanner-integration"]

    U006["006 · operator-identity"]
    U007["007 · batch-management"]
    U008["008 · recipe-and-materials"]

    U009["009 · weighing-session<br/><i>the station as a domain</i>"]

    U011["011 · ticketing-and-printing"]
    U012["012 · station-ui<br/><i>3 views, no business rule</i>"]

    U001 --> U003
    U001 --> U004
    U001 --> U007
    U001 --> U008
    U001 --> U009
    U001 --> U012

    U002 -.-> U003
    U002 -.-> U004
    U002 -.-> U005
    U002 -.-> U011

    U010 --> U003
    U010 --> U006
    U010 --> U007
    U010 --> U009

    U003 --> U007
    U003 --> U008
    U003 --> U009
    U003 --> U012

    U004 --> U009
    U004 --> U012

    U005 --> U006
    U005 --> U007
    U005 --> U008

    U006 --> U009
    U006 --> U012
    U007 --> U008
    U007 --> U009
    U007 --> U012
    U008 --> U009
    U008 --> U012

    U009 --> U011
    U009 --> U012
    U011 --> U012

    class U001,U002,U010 wave1
    class U003,U004,U005 wave2
    class U006,U007,U008 wave3
    class U009 wave4
    class U011,U012 wave5
```

Colour is wave: **blue** = wave 1 (no dependencies) · **teal** = wave 2 (adapters) · **amber** = wave 3
(domain) · **red** = wave 4 (orchestration) · **purple** = wave 5 (output).

<details>
<summary>Same graph as plain text</summary>

```text
  ┌─────────────────────┐   ┌──────────────────────┐   ┌─────────────────────────┐
  │ 001 weighing-kernel │   │ 002 dummy-           │   │ 010 audit-and-          │
  │   (no deps)         │   │     integrations     │   │     traceability        │
  └──────────┬──────────┘   │   (no deps)          │   │   (no deps, sink)       │
             │              └──────────┬───────────┘   └────────────┬────────────┘
             │                         │ runtime                    │
     ┌───────┼─────────────┬───────────┴──────┬────────────────┐    │
     ▼       ▼             ▼                  ▼                │    │
  ┌────────────────┐  ┌───────────────┐  ┌──────────────────┐  │    │
  │ 003 orgatex-   │  │ 004 scale-    │  │ 005 scanner-     │  │    │
  │     integration│  │     integration│ │     integration  │  │    │
  └───────┬────────┘  └───────┬───────┘  └────┬────────┬────┘  │    │
          │                   │               │        │       │    │
          ▼                   │               ▼        │       │    │
  ┌────────────────┐          │     ┌──────────────────┐       │    │
  │ 007 batch-     │◄─────────┼─────┤ 006 operator-    │◄──────┴────┤
  │     management │          │     │     identity     │            │
  └───────┬────────┘          │     └────────┬─────────┘            │
          ▼                   │              │                      │
  ┌────────────────┐          │              │                      │
  │ 008 recipe-and-│          │              │                      │
  │     materials  │          │              │                      │
  └───────┬────────┘          │              │                      │
          └──────────┬────────┴──────────────┘                      │
                     ▼                                              │
           ┌──────────────────────┐                                 │
           │ 009 weighing-session │◄────────────────────────────────┘
           └──────────┬───────────┘
                      ▼
           ┌──────────────────────────┐
           │ 011 ticketing-and-       │
           │     printing             │
           └──────────┬───────────────┘
                      ▼
           ┌──────────────────────┐
           │ 012 station-ui       │  ◄── depends on all backend units
           └──────────────────────┘
```

</details>

**Reading the graph**: three units have no dependencies and can start immediately (001, 002, 010). The three
adapters (003, 004, 005) depend only on those. 009 is deliberately the most-dependent unit — it orchestrates
rather than re-implements. 012 sits at the bottom and holds no business rule.

**No cycles.** The nearest thing to one is 006 ↔ 005: identity needs the scanner for badge capture, and the
scanner's failure mode threatens login. That is a dependency plus a known risk, not a cycle — and it is the
open item carried to Checkpoint 3.

## Execution Order

Five waves. Wave 1 exists so that the hardest correctness problem and the data all other units consume are
both settled before anything depends on them.

| Wave | Units | Rationale |
|---|---|---|
| **1** | `001-weighing-kernel` · `002-dummy-integrations` · `010-audit-and-traceability` | No dependencies. The kernel is proven against the Step 22 boundary cases before any consumer exists; the dummies must exist before any adapter can be built against anything (Rule 5); audit is a sink |
| **2** | `003-orgatex-integration` · `004-scale-integration` · `005-scanner-integration` | The three adapters, parallelisable. Each consumes a dummy and establishes its IR-07 boundary |
| **3** | `006-operator-identity` · `007-batch-management` · `008-recipe-and-materials` | Domain units over the adapters. 008 follows 007 |
| **4** | `009-weighing-session` | Orchestrates everything above. The largest unit; nothing else should be in flight |
| **5** | `011-ticketing-and-printing` · `012-station-ui` | Consume a completed session. UI last so it is built against real endpoints, never against hard-coded data (Rule 5) |

This order also satisfies the Workbook's construction sequence: Dummy APIs (Steps 16–18) land in Wave 1,
before the UI work of Step 20.

---

## Independence validation

| Unit | Separate team | Clear interface | Failure contained | Independently deployable |
|---|---|---|---|---|
| 001 weighing-kernel | ✅ | ✅ pure functions | ✅ | ⚠️ library, not a service |
| 002 dummy-integrations | ✅ | ✅ HTTP | ✅ | ✅ |
| 003 orgatex-integration | ✅ | ✅ HTTP + adapter port | ✅ offline path (D-02) | ✅ |
| 004 scale-integration | ✅ | ✅ SSE + commands | ✅ hard stop, scoped to one scale | ✅ |
| 005 scanner-integration | ✅ | ✅ typed identifier | ⚠️ threatens login — open item | ✅ |
| 006 operator-identity | ✅ | ✅ | ✅ | ✅ |
| 007 batch-management | ✅ | ✅ | ✅ | ✅ |
| 008 recipe-and-materials | ✅ | ✅ | ✅ | ✅ |
| 009 weighing-session | ✅ | ✅ | ⚠️ central by design | ✅ |
| 010 audit-and-traceability | ✅ | ✅ append API | ✅ | ✅ |
| 011 ticketing-and-printing | ✅ | ✅ | ✅ off the critical path | ✅ |
| 012 station-ui | ✅ | ✅ consumes HTTP/SSE | ✅ | ✅ |

Two honest exceptions: unit 001 is a **library**, so "independently deployable" does not apply — the skill
lists deployability as *preferred*, not required, and single responsibility, independence, interface clarity
and cohesion all hold. Unit 009 is central **by design**; that is what an orchestration aggregate is.

---

## Open items carried to Checkpoint 3

1. **Scanner failure vs badge login** (005 ↔ 006) — a dead scanner may lock out every operator. Needs a
   manual badge fallback, or FR-33 reclassified as a hard stop.
2. **Surplus arithmetic** (001 + 009) — `actual − target` (prototype line 771) vs `actual − (target + tol)`
   (brief §16). Blocks the final shape of FR-22. **Step 24.**
3. **Barcode payload** (011) — what the ticket barcode encodes is undecided (pin Q18).
4. **Unit 002 has no FR** — justified by Lab Rule 5 and Workbook Steps 16–18, but it is a genuine gap in
   requirement coverage and should be acknowledged, not assumed.
