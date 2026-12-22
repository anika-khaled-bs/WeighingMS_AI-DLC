---
stage: design
bolt: 020-006-operator-identity
created: 2026-12-22T19:02:00Z
---

## Technical Design: session persistence

Sessions live in SQLite rather than memory, because NFR-06 requires an interrupted
batch to resume and the operator is part of what must resume.

The idle timeout is **configuration**. The right value is a floor decision FCI has
not made, so it must not be a compiled constant.

Step-up state is deliberately absent from the session row — there is nothing to
restore, which is how S-3 holds for free.
