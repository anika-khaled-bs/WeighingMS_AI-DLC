---
stage: plan
bolt: 006-002-dummy-integrations
created: 2026-12-22T14:00:00Z
---

## Implementation Plan: Dummy Scanner and Dummy Printer

### Objective

A scanner emitting raw unclassified payloads, and a printer retaining payloads
byte-identically for golden-file comparison.

### Deliverables

| Path | Purpose |
|------|---------|
| `src/scanner/model.ts` · `routes.ts` | Scan intake, subscription, SSE, status |
| `src/printer/model.ts` · `routes.ts` | `POST /api/tickets`, job retrieval, status |

### Technical Approach

**The scanner classifies nothing.** A real scanner returns only a string, and
classification is the station's job (unit 005). A helpful dummy would leave the
station with no classification code at all.

**The printer stores opaque bytes.** Parsing or pretty-printing would make layout
bugs invisible — the stored payload is the evidence that the preview matches what
prints.

### Acceptance Criteria

- Triggered payload arrives intact and unclassified
- Unrecognised payloads delivered unchanged, so rejection is testable
- Printer round-trip is byte-identical
- Printer fault distinguishable from a malformed payload
- Scan payloads never logged — a badge is an authentication factor
