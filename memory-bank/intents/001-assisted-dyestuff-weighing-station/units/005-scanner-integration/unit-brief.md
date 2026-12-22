---
unit: 005-scanner-integration
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: simple-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Scanner Integration

## Purpose

Turn a raw barcode symbol into a **typed, classified identifier** that four different consumers can trust —
batch selection, lot capture, container identity and operator login — and report scanner availability.

## Scope

### In Scope

- The scanner adapter
- Symbol decoding and classification: batch card · operator badge · container · dyestuff lot
- A typed identifier contract consumed by units 006, 007 and 008
- Rejection of unrecognised symbols **with a stated reason** (never a silent no-op)
- Scanner health and unavailable behaviour (FR-33)

### Out of Scope

- What any identifier *means* — consumers decide. This unit does not know what a valid batch is
- Authentication — `006-operator-identity` verifies the badge; this unit only reads it
- Barcode *generation* for the ticket — `011-ticketing-and-printing`

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-33 | Scanner unavailable | Must |

Contributes to FR-03 (batch selection), FR-08 (lot capture), FR-09 (container identity) and FR-28 (badge
login), which are owned elsewhere.

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `ScanEvent` | One scan | raw symbol, symbology, timestamp |
| `ScannedIdentifier` | Classified result | kind (`BATCH` \| `BADGE` \| `CONTAINER` \| `LOT`), value, confidence |
| `ScanRejection` | Typed refusal | raw symbol, reason |
| `ScannerHealth` | Device state | connected, last scan age |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `onScan` | Receive and classify a symbol | `ScanEvent` | `ScannedIdentifier` \| `ScanRejection` |
| `classify` | Determine identifier kind from format | raw symbol | kind, or unrecognised |
| `health` | Device state for the strip | — | `ScannerHealth` |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **3** |
| Must | 3 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-scan-intake** — every scan to reach the station reliably — *Must* — ✅ GENERATED
- [ ] **002-scan-classification** — the station to recognise what I just scanned and reject anything that does not belong — *Must* — ✅ GENERATED
- [ ] **003-scanner-unavailable** — a way to keep working when the scanner fails — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

| Unit | Reason |
|------|--------|
| 002 dummy-integrations | *Runtime* — the Dummy Scanner emits scan events |

### Depended By

| Unit | Reason |
|------|--------|
| 006 operator-identity | Badge capture for login |
| 007 batch-management | Batch card selection |
| 008 recipe-and-materials | Lot and container capture |

### External Dependencies

| System | Purpose | Risk |
|--------|---------|------|
| Barcode scanner | Identifier input | Medium — hardware is commodity, but symbologies and identifier formats are unspecified (pins Q28, Q29) |

---

## Technical Context

### Suggested Technology

Fastify route accepting scan events. Real hardware is typically a keyboard-wedge or serial device, so the
adapter must tolerate both an event-push and an input-capture model without consumers noticing.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Scanner (dummy today) | Device adapter | HTTP today; keyboard-wedge/serial likely later |

### Data Storage

None of its own. Scans are classified and handed on; the audit record of what was scanned belongs to the
consuming unit and to `010-audit-and-traceability`.

---

## Constraints

- **IR-07** — scanner access is confined to this adapter.
- Classification must be **data-driven, not hard-coded**: identifier formats are unconfirmed (pins Q28/Q29),
  so the patterns live in configuration (NFR-14).
- An unrecognised symbol is a **typed rejection with a reason**, never a silent failure. A scan that does
  nothing is indistinguishable from a broken scanner to the operator.
- No credential material is logged — a badge identifier is a credential input (NFR-12).

---

## Success Criteria

### Functional

- [ ] A batch-card scan selects B-24187 through unit 007
- [ ] A badge scan reaches unit 006 for authentication
- [ ] Container and lot scans reach unit 008 and are matched against the expected component
- [ ] An unrecognised symbol produces a visible, reasoned rejection
- [ ] Scanner unavailability is reflected on the status strip and degrades per the agreed policy

### Non-Functional

- [ ] Scan-to-classified-identifier under 100 ms
- [ ] No badge value appears in any log

### Quality

- [ ] Classification patterns are covered by tests for every identifier kind
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-005-1 | Simple | Adapter, scan intake, typed identifier contract |
| bolt-005-2 | Simple | Configurable classification + rejection handling |
| bolt-005-3 | Simple | Health, unavailability, and the agreed degradation policy |

---

## Notes

**This unit carries an unresolved design question that must be settled before it is built.**

The System Context (§7) grades scanner failure as a *soft* degradation — fall back to touch selection from
the queue. But operator login is **badge scan + PIN** (D-05). If both hold, a dead scanner locks every
operator out of the station, and the soft degradation is a fiction.

Two coherent resolutions exist, and they are genuinely different products:

1. **Manual badge entry fallback** — the operator can type a badge id, PIN still required. Keeps the station
   usable; weakens the "badge is physically present" property.
2. **Scanner failure is a hard stop** — the station is unusable without it. Honest, and arguably correct for
   a traceability-critical process, but one commodity device failure then halts dyehouse weighing.

The requirements do not say. **Carried to Checkpoint 3.** This unit must not be built until it is answered,
because the choice changes both this unit and unit 006.
