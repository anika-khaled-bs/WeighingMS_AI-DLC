---
stage: test
bolt: 026-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Test Report: identity verification

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** |

### The trap, closed end to end

Scanning `DYE-1180` while `DYE-4471-Y` is active is **rejected**, with both codes
named. This trap has been carried deliberately in the seed data since bolt 004 and
is now enforced through the full stack: dummy → adapter → cache → classifier →
materials service.

Also covered: a container label scanned where a dyestuff was expected; the audit
event carrying expected and scanned; idempotent re-scan.
