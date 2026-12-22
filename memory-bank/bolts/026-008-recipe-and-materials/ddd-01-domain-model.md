---
stage: model
bolt: 026-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Static Model: identity verification

Story `002-verify-dyestuff-identity`. FR-07.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| V-1 | Matching keys on **`code`**, never the component id prefix | `DYE-4471-B` carries code `DYE-1180`; prefix matching accepts the wrong material |
| V-2 | Verification is a **gate**, not a warning | A dismissible prompt is not verification |
| V-3 | A failure names **both** materials | So the operator knows what to put back and what to fetch |
| V-4 | Failed verification is **audited** | A wrong-dye attempt is what quality asks about |
