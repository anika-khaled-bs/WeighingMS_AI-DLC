---
stage: design
bolt: 031-009-weighing-session
created: 2026-12-22T21:10:00Z
---

## Technical Design: progression and quit

Progression is **derived**, not stored: the active component is the first one with
no active record. That makes it correct after a restart for free, with no state to
get out of step.
