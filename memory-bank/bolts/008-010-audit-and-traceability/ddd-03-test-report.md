---
stage: test
bolt: 008-010-audit-and-traceability
created: 2026-12-22T16:25:00Z
---

## Test Report: audit trail

### Result

| Gate | Result |
|------|--------|
| Tests | **33 passed / 33**, first run |
| Typecheck | clean |
| Lint | clean |

### Coverage by invariant

| Invariant | Notable |
|---|---|
| **A-1** append-only | UPDATE, single DELETE and **bulk DELETE of the whole table** all refused by the trigger; a further test asserts the row is unchanged after a refused update |
| **A-2** monotonic ordering | An event stamped `2020-01-01` appended after one stamped `2026-12-22` still orders second — the clock cannot reorder history |
| **A-3** no credentials | **14 forbidden key names**, plus one nested inside an object (the realistic failure: passing a whole credential object through `detail`), plus a test that the error **names the path** |
| **A-3** again | A grep of the **raw stored rows** for PIN-shaped digit runs and the word `hash` |
| **A-4** durability | Reopen of a real file-backed database; `synchronous` asserted to be FULL |
| **A-5** no samples | The schema is asserted to contain no `WEIGHT_SAMPLE` event type |
| Migrations | Idempotent; recorded |

### The design decision the tests pin down

`assertNoCredentials` **throws** rather than redacting, and there is a test for the
distinction. Redacting is friendlier and worse: the caller would believe the value
was recorded, and a reviewer reading the call site would see an audit event that
appears to carry more than it does. The test asserts that nothing is written at all
when a credential is present.

### Lint rule, third catch

`Number(result.lastInsertRowid)` tripped the NFR-16 selector. A rowid is an
identifier, not a quantity, so it is an explicit justified exception. Running tally
for that rule: **one genuine catch** (float accumulation in the scale model) against
**two non-quantities** (a TCP port, a rowid). The false positives each cost one
comment; the genuine catch would have been a silent drift bug.

### Gaps

- `occurredAt` is caller-supplied with a default. Nothing prevents a caller passing a
  dishonest timestamp — ordering is protected by `seq`, but the recorded time is
  trusted. Acceptable for a single-station deployment; worth noting
- Retention is unimplemented. FCI has not specified a policy and inventing one would
  breach Lab Rule 2

### Wave 1 is complete

Units `001-weighing-kernel` and `002-dummy-integrations` are complete; `010` has its
append half. The traceability-set assembly (bolt `035`) waits on confirmed records
from unit 009, as the plan recorded at D-10.
