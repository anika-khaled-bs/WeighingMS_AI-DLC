---
stage: design
bolt: 017-005-scanner-integration
created: 2026-12-22T18:02:00Z
---

## Technical Design: scan intake and classification

A Simple bolt: adapter plus a pure classifier. Classification is a function over
configuration, so it is testable without hardware.

Payloads are normalised (trimmed, upper-cased) before matching — a scanner prefix
and a lower-case label are both real and neither should be a rejection.
