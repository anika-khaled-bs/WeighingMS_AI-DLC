---
unit: 011-ticketing-and-printing
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: simple-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Ticketing and Printing

## Purpose

Produce the **physical record that accompanies the container to the dyeing machine**: assemble ticket content
from a completed weighing, render it through a **configurable layout**, dispatch it to the printer, and keep
it reprintable when the printer is down.

## Scope

### In Scope

- Ticket content assembly from confirmed weighing records
- Layout as **configuration, not code** (NFR-14) — fields, order, barcode symbology, size
- Printer adapter and dispatch (FR-27)
- Reprint queue and printer-unavailable behaviour (FR-32)
- Printer health for the status strip

### Out of Scope

- Deciding when a batch is complete — `007-batch-management`
- The weighing data itself — `009-weighing-session`
- Reading barcodes — `005-scanner-integration`

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-27 | Generate and print the weighing ticket | Must |
| FR-32 | Printer unavailable | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `Ticket` | One printable record | ticket id, batch, order, machine, shade, date, operator, component lines, verdict, barcode payload |
| `TicketLine` | One component on the ticket | name, target, actual, unit, within-tolerance |
| `TicketLayout` | Configured rendering | field order, labels, symbology, dimensions, language |
| `PrintJob` | A dispatch attempt | ticket ref, state, attempts, last error |
| `PrinterHealth` | Device state | connected, queue depth |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `assembleTicket` | Build ticket content from confirmed records | batch id | `Ticket` |
| `render` | Apply the configured layout | `Ticket`, `TicketLayout` | printer payload |
| `print` | Dispatch to the printer | payload | `PrintJob` |
| `reprint` | Re-dispatch an existing ticket | ticket id | `PrintJob` |
| `health` | Device state for the strip | — | `PrinterHealth` |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **4** |
| Must | 4 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-assemble-ticket** — a ticket assembled from what I actually weighed — *Must* — ✅ GENERATED
- [ ] **002-configurable-layout** — the ticket's fields, order and barcode defined in configuration — *Must* — ✅ GENERATED
- [ ] **003-print-ticket** — to print the ticket when the batch is done — *Must* — ✅ GENERATED
- [ ] **004-printer-unavailable** — a failed printer to be an inconvenience rather than a stoppage — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 009 weighing-session | Confirmed records are the ticket's only source |
| 002 dummy-integrations | *Runtime* — the Dummy Printer captures output |

### Depended By

| Unit | Reason |
|------|--------|
| 012 station-ui | Print action, ticket preview, printer status |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| Ticket printer | Physical record | Medium — printer, language and label content all unspecified (pin Q18). Low impact because it is off the critical path |

---

## Technical Context

### Suggested Technology

Layout loaded from a configuration file at runtime. Adapter emits a neutral payload; the concrete printer
language (ZPL, ESC/POS, raw text) is an adapter concern, chosen when the printer is known.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Printer (dummy today) | Device adapter | HTTP today; printer language later |
| Station UI | API | HTTP JSON |

### Data Storage

| Data | Type | Retention |
|------|------|-----------|
| Tickets | SQLite — **WeighingMS-mastered** | Retained with the weighing record (DR-01) |
| Print jobs / reprint queue | SQLite | Until printed, then retained for audit |
| Layout configuration | File | Changeable without redeployment (NFR-14) |

---

## Constraints

- **FR-32 — printing is off the critical path.** A confirmed record and the OrgaTEX write-back both complete
  whether or not the printer works. This independence is structural, so that a printer fault can never block
  a weighing.
- **NFR-14 — layout is configuration.** No field, label or dimension is a compiled constant. FCI will change
  the label; that must not be a release.
- Ticket content is derived **only** from confirmed `WEIGHING_RECORD`s. It never recomputes a tolerance
  verdict; it reports the one that was recorded.
- Quantities are rendered at the per-unit precision from unit 001 (3 dp kg, 1 dp g), from the recorded
  decimal values.
- **NFR-11** — all ticket text is externalised for translation, English supplied for this build.

---

## Success Criteria

### Functional

- [ ] A completed B-24187 produces a ticket with all five components, targets, actuals and the recorded
      verdict
- [ ] The Dummy Printer captures the payload and it is inspectable
- [ ] With the printer faulted, the batch still completes and posts; the ticket queues for reprint
- [ ] Reprint produces an identical payload
- [ ] Changing the layout configuration changes the output **without a rebuild**

### Non-Functional

- [ ] No quantity is reformatted through a float
- [ ] Printer status is reflected on the strip within 5 s of a state change

### Quality

- [ ] Golden-file test for the rendered payload
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-011-1 | Simple | Ticket model and assembly from confirmed records |
| bolt-011-2 | Simple | Configurable layout and rendering |
| bolt-011-3 | Simple | Printer adapter, dispatch, reprint queue, health |

---

## Notes

The prototype's ticket is **invented and says so** — *"Label content is invented"* (line 612). Its fields are
a reasonable starting shape and are reused as the default configuration, but nothing in it is inherited as
agreed content.

**The barcode payload is undecided.** The prototype's barcode encodes nothing whatsoever — it is 52 bars
generated by a linear-congruential generator purely for appearance (lines 848–856). What it should encode
(batch id alone? batch + component? a URL? a check digit?) and in what symbology is an open item carried from
the System Context. Build the barcode as a configured field with the payload expression in configuration, so
answering the question later is a config change rather than a code change.
