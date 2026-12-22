---
stage: plan
bolt: 038-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Implementation Plan: printing and printer unavailable

Stories `003-print-ticket`, `004-printer-unavailable`. FR-27, FR-32, IR-07.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| P-1 | Printing is **off the critical path** | A printer fault must not block production |
| P-2 | A reprint sends the **stored** payload, never a re-render | Two different tickets for one batch is a traceability defect |
| P-3 | The preview equals the print | Otherwise the preview is a lie |
| P-4 | The queue survives a restart | |
| P-5 | A device fault is distinguishable from a bad payload | One needs a technician, the other a developer |
