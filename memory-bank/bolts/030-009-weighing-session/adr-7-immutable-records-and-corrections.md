---
bolt: 030-009-weighing-session
created: 2026-12-22T21:00:00Z
status: accepted
superseded_by: null
---

# ADR-7: Weighing records are immutable; a correction is a new record

## Context

**DR-02** states that records are immutable once confirmed and that corrections are
new records. The question this ADR settles is *how* that is enforced, and what a
correction actually looks like in the schema.

The `weighing_record` table is the product's output. Everything else — the UI, the
adapters, the dummies — exists to produce these rows. If a row can be edited after
the fact, the station stops being an instrument of record and becomes a spreadsheet
with a scale attached.

Two forces make this harder than it sounds:

1. **Corrections are legitimate.** An operator can weigh the wrong component, or a
   supervisor can discover a recording error after the fact. The requirement is not
   that nothing ever changes; it is that nothing is ever *overwritten*.
2. **There is a tempting shortcut.** Correcting by `UPDATE` is one line, reads
   naturally, and leaves a tidy table with one row per component. The audit trail
   would still show *something* happened. It is wrong for a reason that only
   surfaces later: the original value is gone, so the trail records that a
   correction occurred without being able to say what was corrected.

## Decision

**Immutability is enforced by database triggers, and a correction is a new row that
links back to the one it supersedes.**

- `BEFORE UPDATE` and `BEFORE DELETE` triggers `RAISE(ABORT)` on `weighing_record`.
- **One exception**, expressed in the trigger's `WHEN` clause: setting
  `superseded_by` on a row where it is currently `NULL`, provided every other
  column is unchanged. That is the forward link to a correction.
- A correction inserts a new row carrying `corrects = <original record_id>`.
- A partial unique index enforces one *active* record per component:
  `UNIQUE (batch_id, component_id) WHERE superseded_by IS NULL`.
- The recorded `zone` is **never recomputed** on read.

## Rationale

**Triggers rather than discipline**, for the same reason as the audit trail
(ADR implicit in bolt 008): omitting an update method from the repository is
necessary but not sufficient. There is no ORM here, so there is no generic `save()`
that could rewrite a row — but a hand-written `UPDATE` is one keystroke away, and it
would pass review because it would look like a bug fix. The trigger is the thing
that cannot be forgotten.

**The narrow `WHEN` exception is the part worth scrutinising**, because a trigger
with an exception is weaker than one without. The alternative — a separate
`record_supersession` table — keeps the main table absolutely append-only but makes
"the current record for this component" a join, and makes the partial unique index
impossible. The exception is bounded: the clause asserts the record id, actual
quantity, zone, operator and timestamp are all unchanged, so the only permitted
mutation is the forward pointer. Anything that touches a value is refused.

**The partial unique index is doing real work.** Without it, two active records for
one component become possible through a correction that forgets to supersede the
original, and the totals would double-count. With it, the database refuses.

**Not recomputing the zone** matters more than it looks. An override-confirmed
record is genuinely out of tolerance; recomputing would either print a contradiction
or — if the tolerance has since changed upstream — print a verdict that was never
rendered at the scale. The record states what was decided at the time, which is what
a record is for.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| **Correct by UPDATE** | One line; tidy table, one row per component | The original value is destroyed. The audit records that a correction happened but cannot say what was corrected | Defeats DR-02 entirely, and the loss is silent |
| **Soft delete — a `voided` flag** | Simple; the original survives | A flag is a column like any other, so nothing stops it being set and reset. No link from the void to its replacement | Retains the data but not the relationship, which is what an auditor asks about |
| **Separate supersession table** | `weighing_record` stays absolutely append-only, no trigger exception | "The current record" becomes a join; the partial unique index cannot express the one-active-record rule | The exception is cheaper and narrower than the indirection it avoids |
| **Event sourcing the whole session** | Complete history for free; corrections natural | Reconstructing current state requires replay on every read, on the hot path. Far more machinery than one table needs | Disproportionate. The requirement is immutability, not a full event store |

## Consequences

### Positive

- A confirmed value cannot be altered by any code path, including one written in
  haste six months from now.
- Both sides of a correction survive, with the relationship explicit, so "what was
  this changed from and by whom" is answerable.
- The one-active-record rule is enforced by the database, so totals cannot
  double-count.
- The ticket and the summary report the verdict that was actually rendered at the
  scale.

### Negative

- A trigger with an exception needs reading carefully; the `WHEN` clause is the
  security boundary and is not obvious at a glance.
- Corrections make the table grow with superseded rows. Irrelevant at this scale,
  and the rows are the point.
- Tests that want to tamper with records in order to set up a scenario cannot. That
  is intended, and it did force two tests here to construct state honestly.

### Risks

- **The `WHEN` clause is widened.** Someone needing to fix a typo in a lot id could
  loosen it, and the loosening would look reasonable in a diff. *Mitigation*: tests
  assert `UPDATE` and `DELETE` both throw, and that a value is unchanged after a
  refused update — so a widened clause fails the suite.
- **The correction flow is specified but not yet exercised.** The schema supports
  `corrects` and `superseded_by`; no story in this bolt writes a correction. The
  first bolt that does must add the tests. Recorded as a gap rather than left to be
  discovered.

## Related

- **Stories**: `009/003-confirm-within-tolerance`, `009/004-record-confirmed-weighing`
- **Requirements**: **DR-02**, DR-01, FR-20, FR-29, NFR-13
- **Previous ADRs**: ADR-1 (exact decimals — the values these records preserve),
  ADR-6 (tolerance as data — why the recorded zone is meaningful)
