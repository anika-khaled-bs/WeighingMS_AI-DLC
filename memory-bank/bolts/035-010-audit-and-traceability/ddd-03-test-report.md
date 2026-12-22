---
stage: test
bolt: 035-010-audit-and-traceability
created: 2026-12-22T21:10:00Z
---

## Test Report: traceability set and export

### Result

| Gate | Result |
|------|--------|
| Tests | **262 passed / 262** |

### The recall test

Given lot `2026-0387`, the set returns every batch it entered. That is the question
the whole traceability requirement exists to answer, and it now has a direct
assertion rather than being implied by field coverage.

### Coverage

Audit events included alongside records; a partial set marked incomplete rather
than refused; quantities asserted as JSON **strings** with a negative assertion
against bare numbers; the export itself audited; no credential material present.

### Unit 010-audit-and-traceability is complete.
