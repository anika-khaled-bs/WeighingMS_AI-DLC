---
intent: 001-assisted-dyestuff-weighing-station
phase: inception
status: context-defined
created: 2026-12-21T08:24:40Z
updated: 2026-12-21T08:24:40Z
---

# Assisted Dyestuff Weighing Station — System Context

Derived from the approved Intent (Checkpoint 1) and Requirements FR-01…FR-35 / NFR-01…NFR-16
(Checkpoint 2), plus the behaviour extracted in `ui-analysis.md`.

## System Overview

WeighingMS is a **single-station operator terminal** that sits between the OrgaTEX MES and the person
dispensing powder dyestuffs against a dye recipe. It reads the batch queue and recipe from OrgaTEX, guides
the operator through weighing each component against a tolerance band using floor and precision scales,
records what was *actually* dispensed, and posts actual consumption back to the batch.

It is a **consumer and a contributor**, never a replacement. Per **C-01** there must be no second source of
truth and per **C-02** OrgaTEX is not modified. OrgaTEX remains the sole owner of recipes and scheduling;
WeighingMS owns only what happens on the scale.

**Boundary in one sentence:** everything upstream of batch selection belongs to OrgaTEX, everything from
*"this component, on this scale, in this container"* to *"this is what was dispensed"* belongs to
WeighingMS, and the actual consumption figure crosses back.

---

## 1 · Actors

### Human actors

| Actor | Type | Interaction | Requirements |
|---|---|---|---|
| **Operator** | Human, primary | Authenticates by **badge scan + PIN** (D-05). Selects a batch, weighs each component, confirms readings within tolerance, completes the batch, prints the ticket. The only actor in the normal path | FR-02…FR-21, FR-24…FR-29 |
| **Supervisor** | Human, exception path | Same credential mechanism, elevated authority. Invoked as a **step-up on the operator's session** for privileged actions: tolerance override (FR-23) and, pending the Step 24 decision, surplus compensation approval | FR-23, FR-31, NFR-12 |

The supervisor is **not a second seat**. They walk to the station and authenticate on top of the operator's
session; the operator does not log out. This is forced by NFR-12 (privileged actions require authentication,
credentials never shared) combined with the physical reality of a shop-floor terminal.

> **Not an actor:** the prototype's operator chip (`R. Karim · Shift A`, line 444) is static text. There is
> no login in the prototype at all — this actor model comes from D-03/D-05, not from the UI.

### System actors

| Actor | Type | Role |
|---|---|---|
| **WeighingMS** | The system under construction | Station terminal + local API + local store |
| **OrgaTEX MES** | External system, upstream **and** downstream | Owns batches, recipes, dyestuff master, tolerance rules. Receives actual consumption |

### Device actors

| Device | Count | Role | Requirements |
|---|---|---|---|
| **Scale — precision** | 1 (3 kg class) | Dyestuff components; fine resolution for narrow bands | FR-11…FR-16 |
| **Scale — floor** | 1 (32 kg class) | Auxiliary chemicals in bulk | FR-11…FR-16 |
| **Barcode scanner** | 1 | Batch card, operator badge, container and lot identifiers | FR-02, FR-08, FR-09, FR-24 |
| **Ticket printer** | 1 | Weighing ticket accompanying the container to the machine | FR-27 |

Two scales are modelled as **two distinct device instances**, not one configurable device, because D-04
(smallest scale whose capacity covers the target) requires the system to choose *between* them per
component, and the status strip reports each independently.

---

## 2 · Real systems vs training substitutes

This is the distinction the Workbook asks to be made explicit, and it is the single most important thing on
this page.

| Conceptual system | Real implementation (not available) | Training substitute (**built in this lab**) | Substitute is |
|---|---|---|---|
| OrgaTEX MES | Vendor MES, interface undocumented — brief calls this *"blocking"* (pin Q6) | **Dummy OrgaTEX API** | A product component |
| Precision + floor scale | Physical indicators, make/model/protocol unknown (pin Q15) | **Dummy Scale API** | A product component |
| Barcode scanner | Physical USB/serial scanner | **Dummy Scanner** | A product component |
| Ticket printer | Physical label printer, language unknown (pin Q18) | **Dummy Printer** | A product component |

**The substitutes are not test fixtures.** Per Lab Rule 5 they are real development artifacts, run as
services, and the UI reaches them over HTTP exactly as it would reach the real systems. No scenario data is
embedded in a UI component. The consequence that matters:

> **The contract is the boundary, not the implementation.** Swapping a dummy for the real system must be an
> adapter change and a configuration change — never a change to any unit that consumes it. That is
> **IR-07**, and it is what makes the two still-live assumptions (continuous weight P-A1, compensation
> semantics P-A2) survivable: being wrong costs one adapter, not the UI.

### Why each substitute exists

- **Dummy OrgaTEX** — no interface document exists, so even with FCI access the real integration could not be
  built today. The dummy *defines* the interface we expect, which is itself a deliverable: it is the
  concrete question to put to the vendor.
- **Dummy Scale** — the prototype simulates a pour ramp in the browser (lines 787–800). Rule 5 requires that
  simulation to move behind an API. The dummy also reproduces the ramp shape (fast, easing near target) so
  the ≤200 ms / ≥10 Hz budget (NFR-01, IR-10) is exercised realistically rather than asserted.
- **Dummy Scanner** — the prototype has *no scanner handler at all* (Finding 2.1). There is nothing to port;
  the dummy is the first implementation of scanning.
- **Dummy Printer** — captures ticket output so FR-27 is demonstrable end-to-end (Rule 6) without hardware.

---

## 3 · Context diagram

```mermaid
C4Context
    title System Context — WeighingMS Assisted Dyestuff Weighing Station

    Person(operator, "Operator", "Dispenses dyestuffs. Badge + PIN. Primary actor")
    Person(supervisor, "Supervisor", "Step-up authority for tolerance override")

    System(wms, "WeighingMS", "Station terminal, local API, local store. Guides weighing, records actual consumption")

    System_Ext(orgatex, "OrgaTEX MES", "Owns batches, recipes, dyestuff master, tolerances. Receives actual consumption")
    System_Ext(scale, "Scales (3 kg / 32 kg)", "Continuous weight, tare, status")
    System_Ext(scanner, "Barcode scanner", "Batch card, badge, container, lot")
    System_Ext(printer, "Ticket printer", "Weighing ticket")

    Rel(operator, wms, "Selects batch, weighs, confirms, prints", "Touch / F-keys")
    Rel(supervisor, wms, "Authorises override", "Badge + PIN step-up")

    Rel(orgatex, wms, "Batch queue, recipe, tolerances, dyestuff master", "HTTP")
    Rel(wms, orgatex, "Actual consumption, weighing status", "HTTP, idempotent")

    Rel(scale, wms, "Weight stream, stability, status", "SSE")
    Rel(wms, scale, "Tare, zero, select", "HTTP")
    Rel(scanner, wms, "Scanned identifier", "HTTP")
    Rel(wms, printer, "Ticket payload", "HTTP")
```

### Integration boundary — real vs substitute

Shows where the swap happens. Each adapter is the only code that knows whether it is talking to a dummy or
the real thing.

```mermaid
flowchart LR
    subgraph WMS["WeighingMS — in scope"]
        UI["React terminal UI"]
        API["Fastify local API"]
        DB[("SQLite<br/>local store")]
        subgraph ADPT["Adapter layer — IR-07 boundary"]
            A1["OrgaTEX adapter"]
            A2["Scale adapter"]
            A3["Scanner adapter"]
            A4["Printer adapter"]
        end
        UI -->|HTTP + SSE| API
        API --> DB
        API --> ADPT
    end

    subgraph DUMMY["Training substitutes — built in this lab"]
        D1["Dummy OrgaTEX API"]
        D2["Dummy Scale API"]
        D3["Dummy Scanner"]
        D4["Dummy Printer"]
    end

    subgraph REAL["Real systems — not available"]
        R1["OrgaTEX MES"]
        R2["Scale indicators"]
        R3["Barcode scanner"]
        R4["Label printer"]
    end

    A1 --> D1
    A2 --> D2
    A3 --> D3
    A4 --> D4
    A1 -.->|"future: config swap only"| R1
    A2 -.-> R2
    A3 -.-> R3
    A4 -.-> R4
```

---

## 4 · Data flows

### Inbound — into WeighingMS

| # | From | Data | Protocol | Validation required |
|---|---|---|---|---|
| IN-1 | OrgaTEX | **Batch queue** — batch id, order, machine, fabric/lot, shade, component count, status | HTTP `GET /api/batches`, JSON | Status must be in a known enum; only `RELEASED` and `WEIGHING` are selectable (**D-06**) |
| IN-2 | OrgaTEX | **Recipe** — ordered components: code, name, target quantity, unit, tolerance, dyestuff reference | HTTP `GET /api/batches/:id/recipe`, JSON | Quantities parsed as **decimal strings, never JSON numbers** (NFR-16). Unit in `{g, kg}`. Tolerance present and non-negative |
| IN-3 | OrgaTEX | **Dyestuff master** — code, name, display colour | HTTP, JSON | Referential: every recipe component resolves |
| IN-4 | OrgaTEX | **Tolerance rules** | HTTP, JSON | Absolute per component (BR-P1); the entity supports PERCENT/ABSOLUTE/BANDED for future use |
| IN-5 | Scale | **Weight stream** — value, unit, stability flag, timestamp | **SSE**, ≥10 Hz | Monotonic timestamps; unit matches the component; stale stream detected |
| IN-6 | Scale | **Device status** — ready / fault / calibration due | HTTP `GET /api/scales/:id/status` | Drives the status strip and blocks weighing on fault |
| IN-7 | Scanner | **Scanned identifier** — raw symbol + inferred kind | HTTP | Classified as batch card / badge / container / lot; unrecognised symbols rejected with a reason |
| IN-8 | Operator | **Credential** — badge + PIN | Local | PIN verified against a salted hash. **Never logged** |
| IN-9 | Operator | **Confirmation** of a reading | Local | Server-side re-check of the tolerance band — the disabled button is an affordance, not the rule (Finding 8.1) |
| IN-10 | Supervisor | **Override authorisation** | Local, step-up | Authority verified; reason captured; always audited |

### Outbound — out of WeighingMS

| # | To | Data | Protocol | Guarantee |
|---|---|---|---|---|
| OUT-1 | OrgaTEX | **Actual consumption** per component — target, actual, tolerance result, lot, container, operator, timestamps | HTTP `POST /api/batches/:id/consumption` | **Idempotent** by batch + component. Retried from the `SYNC_ENTRY` queue until acknowledged (IR-05, D-02) |
| OUT-2 | OrgaTEX | **Weighing status** on the batch | HTTP | At-least-once, idempotent (IR-06) |
| OUT-3 | Scale | **Tare / zero / select** command | HTTP `POST /api/scales/:id/tare` | Acknowledged before the operator is told it succeeded |
| OUT-4 | Printer | **Ticket payload** — batch header, component TGT/ACT lines, tolerance verdict, barcode content, batch id | HTTP `POST /api/tickets` | Layout is **configuration, not code** (NFR-14) |
| OUT-5 | Operator | Live weight, zone, remaining, status line | SSE to the browser | ≤200 ms end-to-end (NFR-01) |
| OUT-6 | Audit store | `AUDIT_EVENT` for every confirm, override, compensation, login, sync | Local, append-only | Immutable, exportable (DR-01, NFR-13) |

**Barcode content is an open question** (pin Q18 / Q-P12). The prototype's barcode encodes nothing — it is
52 bars from a linear-congruential generator (lines 848–856). The payload is a decision, not an inheritance.

---

## 5 · Ownership

Per brief §9.3. The local database is authoritative **only** for WeighingMS-mastered data; OrgaTEX-sourced
data is cached and never authoritative (**DR-03**).

| Data | Master | WeighingMS role |
|---|---|---|
| Batch header | **OrgaTEX** | Cache; write weighing status back (IR-06) |
| Recipe, components, tolerance rules | **OrgaTEX** | Read-only cache |
| Dyestuff master | **OrgaTEX** | Read-only cache |
| Dyestuff lot | OrgaTEX if available, else WeighingMS | Read or master |
| Container master | **WeighingMS** | Master |
| Scale config & calibration | **WeighingMS** | Master |
| Operator & credentials | **WeighingMS** | Master |
| Weighing records, compensations, overrides, audit | **WeighingMS** | Master |
| Actual consumption | **OrgaTEX** | Write (IR-05) |

Cached OrgaTEX tables are kept visibly separate from mastered tables in the schema, so the distinction is
enforced by structure rather than by documentation.

---

## 6 · Integration boundaries

| Boundary | Rule | Source |
|---|---|---|
| **B1 · OrgaTEX adapter** | *All* OrgaTEX interaction is confined to one replaceable adapter. No unit outside it knows the wire format | **IR-07** |
| **B2 · Scale adapter** | Weight enters as a stream behind one adapter. Whether the source is continuous or stabilised-only (**P-A1**, pin Q16) is invisible above this line | IR-10, NFR-01 |
| **B3 · Scanner adapter** | Raw symbol decoding and classification happens here; units above receive a typed identifier | FR-24 |
| **B4 · Printer adapter** | Receives a structured payload; layout resolved from configuration | NFR-14 |
| **B5 · UI ↔ API** | The browser holds no business rule. Tolerance evaluation is re-checked server-side on confirm | Finding 8.1 |
| **B6 · Quantity boundary** | Quantities cross every boundary as **decimal strings**. Parsing to `number` anywhere is a defect | **NFR-16** |

B6 is the one that silently breaks everything else. A JSON number at any hop — dummy response, SSE frame,
SQLite column, HTTP body — reintroduces IEEE-754 at exactly the comparison BR-P1 depends on, and the Step 22
boundary cases (93.5 / 94.5) are precisely where it shows.

---

## 7 · Failure boundaries

What happens when each external party is unavailable. This is where **D-02** (offline + deferred sync) earns
its place.

| Party unavailable | Station behaviour | Degradation | Source |
|---|---|---|---|
| **OrgaTEX** | **Weighing continues.** A full batch is weighable offline against cached recipe data. Confirmed records queue in `SYNC_ENTRY` and post when the link returns | Cannot *start* a batch absent from the cache. Status strip shows the link down and the pending count | **NFR-03, AC-09, D-02** |
| **Scale** | **Weighing stops** for the affected component. No reading may be confirmed without a live source — there is no manual-entry path | Hard stop. A component on the other scale may proceed | FR-30, NFR-05 |
| **Scanner** | Degrades to manual selection from the queue; batch and component identity still verified against the recipe | Soft. Operator login needs the scanner for badge capture — see the open item below | FR-24 |
| **Printer** | Weighing and the OrgaTEX write-back both **complete**. The ticket queues for reprint | Soft. Printing is never on the critical path to a confirmed record | FR-27 |
| **Local store** | **Total stop.** The local DB is the system of record while offline; losing it loses durability | Fatal — WAL + `synchronous = FULL` so a confirmed record survives a power cut with zero loss | NFR-05 |
| **Power** | On restart the session resumes at the in-progress component; confirmed records are intact | Recoverable | **NFR-06** |

**Ordering guarantee that matters:** a reading is durable locally *before* the operator is told it was
confirmed (NFR-05), and the OrgaTEX post happens *after*, asynchronously. The operator is never waiting on
the network, and the network can never lose a record that the operator believes is saved.

> **Open item surfaced by this analysis.** If scanner failure degrades to manual selection, but login is
> badge-scan-based (D-05), then a dead scanner locks every operator out. Either a manual badge-entry
> fallback exists, or scanner failure is a hard stop rather than a soft one. The requirements do not say.
> **Carried to Checkpoint 3** rather than resolved silently.

---

## 8 · High-level constraints

| # | Constraint | Consequence |
|---|---|---|
| C-01 | No second source of truth | OrgaTEX-sourced data is cached, never mastered |
| C-02 | OrgaTEX is not modified | Integration is read + append-consumption only |
| NFR-03 | Full offline weighing | Local store, local auth, no cloud IdP at any price |
| NFR-16 | Fixed-point decimal; floating point prohibited | Decimal strings across every boundary; `TEXT` columns; no ORM |
| NFR-14 | Scale, tolerance, label and language configurable without redeployment | No compiled constants for any of the four |
| NFR-07 | Gloved operation, ≥15 mm touch targets | Touch + physical F-keys, both |
| IR-07 | External access behind adapters | The dummy/real swap is configuration |
| — | Single-station, on-premise deployment | No multi-tenancy, no horizontal scaling concern |

## 9 · Key NFR goals guiding construction

| Goal | Target | Drives |
|---|---|---|
| Weight display latency | **≤ 200 ms** at ≥10 Hz | SSE over polling; dummy scale must sustain the rate |
| Batch selection response | ≤ 3 s online | Cache-first read path |
| Confirmed record durability | **Zero loss** on power cut | WAL + `synchronous = FULL`; durable-before-acknowledged |
| Offline capability | Full batch weighable | `SYNC_ENTRY` queue; cached recipes |
| Session resumability | Resumes at in-progress component | Persisted session state |
| Tolerance correctness | Exact at the band edges | Decimal throughout; boundaries as explicit test cases |

---

## Open items carried to Checkpoint 3

1. **Scanner failure vs badge login** — a dead scanner may lock out all operators (§7). Needs a fallback or a
   reclassification to hard stop.
2. **Barcode payload** — what the ticket barcode encodes is undecided (pin Q18).
3. **Surplus arithmetic** — `actual − target` (prototype line 771) vs `actual − (target + tol)` (brief §16).
   Step 24, with A-08.
4. **Continuous vs stabilised weight** (P-A1, pin Q16) — absorbed behind boundary B2, but still unconfirmed.
