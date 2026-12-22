---
bolt: 009-003-orgatex-integration
created: 2026-12-22T17:00:00Z
status: accepted
superseded_by: null
---

# ADR-3: Cached MES data is structurally separated from mastered data

## Context

Two brief constraints pull against each other.

**NFR-03 / A-03** require a full batch to be weighable while OrgaTEX is unreachable.
That means the station must hold a local copy of batches, recipes and material
masters.

**C-01** forbids a second source of truth, and **DR-03** states cached OrgaTEX data
is never authoritative.

A local copy that the station reads from *is* a second source of truth unless
something prevents it becoming one. The danger is not dramatic: it is a service six
months from now joining `batch` to a weighing record and never asking how old the
batch row is, or a status check reading the cache because that is the convenient
table. Both produce a station that quietly operates on stale MES data and reports
nothing unusual.

The failure is silent in the same way NFR-16 breaches are silent. A three-day-old
recipe looks exactly like a current one.

## Decision

**Cached MES data is separated from WeighingMS-mastered data structurally, in three
places at once.**

1. **Naming.** Every table holding MES data is prefixed `cached_` —
   `cached_batch`, `cached_component`. Mastered tables are unprefixed. A query
   cannot touch MES data without the table name saying so.
2. **Schema.** Every cached row carries `refreshed_at`. There is no path to read a
   cached row without its age being available.
3. **Type.** Every value returned from a cache repository carries
   `authoritative: false` as a literal-typed field, so the distinction is visible at
   the call site and not only in the schema.

Alongside these:

- A **refresh replaces**. A batch the MES no longer lists is deleted from the cache,
  because retaining it would be the cache asserting something the MES denies.
- **Age is measured from the last successful contact**, never the last attempt. A
  failed poll every five seconds must not make three-day-old recipes look fresh.
- The station **never writes** to cached tables except through a refresh.

## Rationale

The constraint is easy to state and easy to lose. "Don't treat the cache as
authoritative" is a sentence in a document; `cached_batch` is a name that appears in
every query that touches it.

The three mechanisms are deliberately redundant because they fail differently. Naming
survives refactors but not a developer who reads it as decoration. The `refreshed_at`
column survives that but can be selected and ignored. The `authoritative: false`
field is the one a reviewer sees at the point of use. Any one alone is a convention;
together they are hard to breach by accident.

Deleting on refresh is the detail most likely to be argued with, because retaining
rows looks more robust. It is not: a cancelled batch that stays selectable is a
station offering work the MES has withdrawn. The exception is an **active** batch,
which must be reported rather than silently dropped — that belongs to unit 007 and is
recorded as a story edge case.

Measuring age from last success rather than last attempt is a small decision with a
large failure mode. With the MES down and a five-second poll, a naive implementation
refreshes `refreshed_at` on every failed attempt and the UI shows "updated 3 seconds
ago" over three-day-old data. That is worse than showing nothing.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| **One schema, a `source` column** | Fewer tables; uniform queries | A column is trivially omitted from a `WHERE`, and the default behaviour of a forgotten filter is to return cached rows as if mastered | The failure mode is silence. Separation must be impossible to forget, not merely possible to remember |
| **Cache in memory only** | Cannot be mistaken for durable truth | Defeats NFR-03 entirely — a restart during an MES outage would leave the station unable to weigh | Contradicts the requirement the cache exists to satisfy |
| **No cache; fail when the MES is down** | Zero ambiguity about authority | Fails NFR-03, A-03 and AC-09. Production stops because the office network does | Not an option the brief leaves open |
| **Cache with a TTL that hard-expires** | Stale data cannot be served at all | A TTL that expires mid-outage stops the station precisely when the cache is most needed | Staleness should be *visible*, not fatal. The operator decides whether to proceed |

## Consequences

### Positive

- DR-03 is enforced by the schema rather than by review.
- Cache age is always answerable, so the status strip (FR-34) can be honest about
  staleness rather than implying freshness.
- The cache cannot drift into asserting batches the MES has withdrawn.
- A future developer joining to `cached_batch` sees the word *cached* in their own
  query.

### Negative

- Two naming conventions in one schema, which looks inconsistent until the reason is
  known. Mitigated by the comment block on migration 2.
- `authoritative: false` is a field that is always the same value, which reads as
  redundant. It is: deliberately, at the point where redundancy is cheapest.
- Deleting on refresh means an MES hiccup that returns a short list will prune the
  cache. Acceptable because the next successful refresh restores it, and because a
  malformed response is rejected before it reaches the cache at all.

### Risks

- **An active batch pruned mid-weighing.** A batch withdrawn upstream while being
  weighed would vanish from the cache. *Mitigation*: unit 007 must report this rather
  than silently dropping it; recorded as an edge case on story `007/001`. Not handled
  in this bolt.
- **Partial refresh on a slow link.** A timeout mid-refresh leaves the cache
  unchanged rather than partially updated, because the replace runs in one
  transaction. Verified by test.

## Related

- **Stories**: `003/001-read-batch-queue`, `003/002-read-recipe-and-masters`
- **Requirements**: DR-03, C-01, NFR-03, FR-01, FR-31
- **Standards**: `data-stack.md` specifies SQLite and no ORM; this ADR adds the
  cached/mastered split on top of it
- **Previous ADRs**: ADR-1, ADR-2 (both bolt 001). The common thread is making a
  silent failure mode structurally unavailable rather than merely discouraged
