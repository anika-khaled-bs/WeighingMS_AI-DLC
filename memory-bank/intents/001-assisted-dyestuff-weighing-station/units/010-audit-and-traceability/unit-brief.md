---
unit: 010-audit-and-traceability
intent: 001-assisted-dyestuff-weighing-station
unit_type: backend
default_bolt_type: ddd-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Audit and Traceability

## Purpose

Keep an **append-only, immutable record of everything that must be provable** — confirmations, overrides,
compensations, logins, sync events — retained for at least five years and exportable on demand (DR-01,
NFR-13).

Closing the traceability gap between recipe issue and actual consumption is the reason this product exists.
This unit is where that claim is made good.

## Scope

### In Scope

- The `AUDIT_EVENT` store, append-only
- A write API used by every unit that performs an auditable action
- **Immutability enforced in the data layer** — no `UPDATE`, no `DELETE`, for any caller
- Retention policy (≥ 5 years)
- Export for inspection and for FCI's own records
- The full traceability set assembled per weighing (FR-29)

### Out of Scope

- Deciding *what* is auditable — each unit declares its own events
- The weighing records themselves — `009-weighing-session` owns those; this unit records that they happened
- Any business rule. An audit store that interprets is an audit store that can be wrong

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-29 | Record the full traceability set and audit trail | Must |

---

## Domain Concepts

### Key Entities

| Entity | Description | Attributes |
|--------|-------------|------------|
| `AuditEvent` | One thing that happened | event id, type, actor, subject, payload, occurred-at, recorded-at |
| `AuditEventType` | Closed enumeration | login, login-failed, step-up, batch-selected, component-confirmed, override-applied, correction, sync-attempt, sync-acknowledged, print, calibration-block |
| `TraceabilitySet` | Everything provable about one weighing | batch, component, target, actual, tolerance result, lot, container, tare, scale, operator, timestamps, override ref |
| `AuditExport` | A retrievable extract | range, filter, format, generated-at |

### Key Operations

| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| `append` | Record an event. **The only write operation** | `AuditEvent` | event id |
| `traceFor` | Assemble the traceability set for a weighing | batch, component | `TraceabilitySet` |
| `export` | Extract a range for inspection | range, filter | `AuditExport` |
| `verifyIntegrity` | Confirm nothing has been altered | range | report |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **3** |
| Must | 2 |
| Should | 1 |
| Could | 0 |

### Stories

- [ ] **001-append-audit-events** — every significant action at the station recorded in an append-only trail — *Must* — ✅ GENERATED
- [ ] **002-assemble-traceability-set** — the complete traceability set for a batch in one place — *Must* — ✅ GENERATED
- [ ] **003-export-traceability** — to export a batch's traceability set — *Should* — ✅ GENERATED

---

## Dependencies

### Depends On

*None.* A sink by design — which is why it can be built in Wave 1 and proven independently.

### Depended By

| Unit | Reason |
|------|--------|
| 003 orgatex-integration | Sync attempts and acknowledgements |
| 006 operator-identity | Logins, failures, step-ups |
| 007 batch-management | Selection, start, completion |
| 009 weighing-session | Confirmations, overrides, corrections |

### External Dependencies

None.

---

## Technical Context

### Suggested Technology

SQLite append-only table. WAL with `synchronous = FULL`, consistent with the durability requirement on
confirmed records. Writes are guarded so that the absence of an `UPDATE`/`DELETE` path is structural rather
than conventional.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| All writing units | Internal | Function call on the append port |
| Export | API | HTTP, authenticated |

### Data Storage

| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| `AUDIT_EVENT` | SQLite, append-only | Bounded by manual weighing throughput — a few hundred events per shift | **≥ 5 years** (DR-01) |

---

## Constraints

- **DR-01** — retention of at least five years for weighing records, compensations, overrides and audit
  events.
- **NFR-13** — audit records are immutable and exportable.
- **No `UPDATE`, no `DELETE`, for anyone**, enforced in the data layer. Caller discipline is not a control.
- **Credentials must never be logged or audited** — a failed login is recorded as an event; the attempted
  PIN is not (NFR-12).
- **Never audit the weight stream.** At ≥10 Hz it would bury every real record
  (`coding-standards.md`). Only the confirmed value is auditable.
- Timestamps distinguish `occurred-at` from `recorded-at`, because an event may be recorded after an offline
  period and conflating the two would misrepresent the sequence.
- Audit writes must not block the operator path; a confirmation is never held up by an audit write, but it
  is never silently dropped either.

---

## Success Criteria

### Functional

- [ ] Every confirmation, override, login and sync event produces exactly one audit entry
- [ ] The traceability set for a confirmed component contains all of: batch, component, target, actual,
      tolerance result, lot, container, tare, scale, operator and timestamps
- [ ] Export returns a complete, readable extract for a date range
- [ ] An attempt to modify or delete an audit entry fails, by any route

### Non-Functional

- [ ] No credential material appears in any audit entry, verified by a scanning test
- [ ] No weight-stream sample is audited
- [ ] Audit entries survive a power cut with the confirmation they accompany

### Quality

- [ ] A test proves the absence of an `UPDATE`/`DELETE` path
- [ ] Integrity verification covers an intentionally-tampered fixture
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-010-1 | DDD | Model `AuditEvent` and the closed event-type enumeration; **ADR on append-only enforcement** |
| bolt-010-2 | DDD | Append port, durability, and the no-mutation guarantee |
| bolt-010-3 | DDD | Traceability set assembly and export |

---

## Notes

Cross-cutting audit owned by *"whoever writes to it first"* is exactly the thing that rots. Immutability and
retention need one owner enforcing them in the data layer; spread across six units they become six slightly
different conventions, and the one that matters is always the one that was convenient to skip.

Making it a dependency-free sink has a practical payoff: it can be built and proven in Wave 1, so every later
unit writes to an audit store that already works, rather than to a stub that is made real afterwards.
