---
last_updated: 2026-12-22T23:00:00Z
total_decisions: 8
---

# Decision Index

This index tracks all Architecture Decision Records (ADRs) created during Construction bolts.
Use this to find relevant prior decisions when working on related features.

## How to Use

**For Agents**: Scan the "Read when" fields below to identify decisions relevant to your current task. Before implementing new features, check if existing ADRs constrain or guide your approach. Load the full ADR for matching entries.

**For Humans**: Browse decisions chronologically or search for keywords. Each entry links to the full ADR with complete context, alternatives considered, and consequences.

---

## Decisions

<!-- Entries are appended below in reverse chronological order (newest first) -->

### ADR-8: Manual credential entry when the scanner is unavailable

- **Status**: accepted
- **Date**: 2026-12-22
- **Bolt**: 018-005-scanner-integration (005-scanner-integration)
- **Path**: `bolts/018-005-scanner-integration/adr-8-manual-credential-fallback.md`
- **Summary**: System Context graded scanner failure as soft while D-05 made login badge-scan + PIN, so a dead scanner locked out every operator and a cheap consumable could halt production, failing NFR-05. Manual operator-id entry with the PIN still required is permitted **only while the scanner is actually unavailable**, throttled at three attempts instead of five, and audited as `degraded: true` — because a typed operator id is an identifier, not a secret, so this path is **one factor, not two**.
- **Read when**: Touching login, the login screen, or scanner health; **tempted to make manual entry always available** (don't — it becomes the default, badges become decorative, and the second factor is lost permanently rather than during an outage; a test asserts the gate); assessing the evidentiary weight of a batch (the audit distinguishes `badge+pin` from `manual+pin`); **open for FCI** — whether a faked scanner outage needs a process control.

### ADR-7: Weighing records are immutable; a correction is a new record

- **Status**: accepted
- **Date**: 2026-12-22
- **Bolt**: 030-009-weighing-session (009-weighing-session)
- **Path**: `bolts/030-009-weighing-session/adr-7-immutable-records-and-corrections.md`
- **Summary**: DR-02 requires confirmed records to be immutable with corrections as new records; correcting by UPDATE is one line and reads naturally but destroys the original, so the audit can say a correction happened without saying what was corrected. Enforced by BEFORE UPDATE/DELETE triggers with one narrow exception — setting `superseded_by` on a row where it is NULL, every other column unchanged — plus a partial unique index giving one active record per component.
- **Read when**: Writing or reading `weighing_record`; **implementing the correction flow** (the schema supports it, no story has exercised it yet — the first one must add tests); tempted to widen the trigger's WHEN clause to fix a typo (don't — tests assert UPDATE and DELETE both throw); wondering why the recorded zone is never recomputed on read.

### ADR-6: Tolerance is absolute data on the component, never a derived percentage

- **Status**: accepted
- **Date**: 2026-12-22
- **Bolt**: 025-008-recipe-and-materials (008-recipe-and-materials)
- **Path**: `bolts/025-008-recipe-and-materials/adr-6-tolerance-is-absolute-data.md`
- **Summary**: The five seed tolerances are 0.484%, 0.518%, 0.532%, 0.500% and 0.500% of their targets — clustered near 0.5% but not a consistent fraction, which makes a derived percentage an attractive and silent mistake. Tolerance is stored and transported as an absolute quantity exactly as the MES supplies it; a derived 0.5% would narrow Yellow RGB's band by 6% and reject readings the recipe permits, with no visible symptom.
- **Read when**: Tempted to derive tolerance from target as a percentage (**don't** — four of five components would still look right); adding a component or changing the seed data; handling an MES that supplies percentages (convert once at the adapter, never in the domain); wondering why tolerance evaluation needs no multiplication.

### ADR-5: Local-only authentication with scrypt, and one-shot supervisor step-up

- **Status**: accepted
- **Date**: 2026-12-22
- **Bolt**: 019-006-operator-identity (006-operator-identity)
- **Path**: `bolts/019-006-operator-identity/adr-5-local-authentication-and-kdf.md`
- **Summary**: NFR-03 requires offline weighing so no external identity provider can be in the login path, and D-05's badge + PIN introduces a very low-entropy secret — a six-digit PIN is one of a million, with no password policy available because entry must work with gloves. scrypt at N=2^16 in Node's standard library (chosen over argon2id to avoid a native build dependency on a single-node station), with constant-time comparison, a decoy KDF run on unknown badges to close the timing oracle, and supervisor step-up as a one-shot grant that stores no elevated state.
- **Read when**: Touching login, sessions, PINs or supervisor override; **tempted to lower the scrypt cost to speed up login** — that cost is the only defence a six-digit PIN has, and a test asserts the floor; adding a privileged action (register it in `authorisation.ts`, which fails closed); wondering why self-authorised overrides are flagged rather than blocked; considering an elevated session after step-up (don't — a supervisor who walks away leaves an elevated terminal).

### ADR-4: Server-sent events for the live weight stream

- **Status**: accepted
- **Date**: 2026-12-22
- **Bolt**: 013-004-scale-integration (004-scale-integration)
- **Path**: `bolts/013-004-scale-integration/adr-4-sse-for-the-weight-stream.md`
- **Summary**: NFR-01 caps display lag at 200 ms and IR-10 requires at least 10 readings/second, so the sampling interval alone spends half the budget and polling is arithmetically excluded. SSE is chosen over WebSocket because the stream is strictly one-way and automatic reconnection is the feature that actually matters; commands stay on plain HTTP so the stream never becomes bidirectional.
- **Read when**: Touching the weight stream on either leg; **measuring or debugging NFR-01 latency** — the transport half is measured at p95 ≤ 100 ms, the render half is still owed by bolt 043; considering putting a command on the stream (don't — a lost sample is replaceable, a lost command is not); deploying behind a proxy, which could buffer the stream and destroy the guarantee invisibly.

### ADR-3: Cached MES data is structurally separated from mastered data

- **Status**: accepted
- **Date**: 2026-12-22
- **Bolt**: 009-003-orgatex-integration (003-orgatex-integration)
- **Path**: `bolts/009-003-orgatex-integration/adr-3-cache-is-never-authoritative.md`
- **Summary**: NFR-03 requires a local copy of MES data so weighing survives an outage, while C-01 and DR-03 forbid that copy becoming a second source of truth. Cached data is separated structurally in three redundant places — a `cached_` table prefix, a mandatory `refreshed_at` column, and an `authoritative: false` field on every returned value — with refresh replacing rather than merging and age measured from the last *successful* contact.
- **Read when**: Reading or writing anything from a `cached_*` table; adding a new cached MES collection; displaying data freshness or staleness in the UI; wondering why a withdrawn batch disappears from the queue; **handling the case where an active batch is pruned mid-weighing** — recorded as an open risk, owed by unit 007.

### ADR-2: Scope `decimal.js` configuration to a private constructor

- **Status**: accepted
- **Date**: 2026-12-21
- **Bolt**: 001-001-weighing-kernel (001-weighing-kernel)
- **Path**: `bolts/001-001-weighing-kernel/adr-2-scoped-decimal-configuration.md`
- **Summary**: `tech-stack.md` selects `decimal.js` as the mechanism for NFR-16 but says nothing about how it is configured, which is where the residual risk sits. The sealed core creates a private `Decimal` constructor with explicitly pinned configuration, and all quantity arithmetic uses that constructor rather than the global `Decimal`.
- **Read when**: Touching anything in `packages/shared/internal/`; adding a `decimal.js` dependency to another package; upgrading `decimal.js`; **introducing `multiply` or `divide`** — the pinned `precision` value is deliberately unjustified until an operation can exceed its inputs' precision, and that ADR must justify it; debugging an arithmetic result that differs between processes.

### ADR-1: Brand `Quantity` by wrapper, not by intersection

- **Status**: accepted
- **Date**: 2026-12-21
- **Bolt**: 001-001-weighing-kernel (001-weighing-kernel)
- **Path**: `bolts/001-001-weighing-kernel/adr-1-quantity-brand-by-wrapper.md`
- **Summary**: NFR-16 prohibits floating point for quantities, and `coding-standards.md` sketches a branded **intersection** type that would inherit `toNumber`, `round` and `toFixed` from `Decimal` — breaching invariants I-1 and I-4 on every quantity in the product. `Quantity` is instead an opaque **wrapper** over `Decimal` whose underlying value is never exposed, with no `toNumber` and no rounding method except display-only `format`.
- **Read when**: Working with quantities, weights, targets, tolerances, tare or surplus **anywhere** in the product; wanting a raw `number` from a quantity — the answer is no, and the conversion belongs at the consuming integration's boundary from the *formatted string*; adding an operation to `packages/shared/quantity.ts`; wondering why call sites use `add(a, b)` rather than `a.plus(b)`; reconciling the codebase against the intersection sketch still shown in older copies of `coding-standards.md`. **Supersede this ADR explicitly rather than amending it quietly if `toNumber` is ever proposed.**

---

## Notes

Both ADRs come from the first bolt of the first unit, which is not a coincidence: `001-weighing-kernel` exists
to satisfy **NFR-16**, the product's dominant constraint, and both decisions are about making a breach of it
*unrepresentable* rather than merely discouraged. They share one mechanism — the sealed core — so ADR-2
depends on ADR-1 having been decided first.

The common thread, and the reason both were judged ADR-worthy: **floating-point corruption of a weight is
silent**. The figure stays plausible, the batch completes, the ticket prints, the MES accepts the posting. No
checksum, no second measurement, no operator cross-check on the fourth decimal place. Where an error cannot be
detected after the fact, the only effective control is preventing its representation.
