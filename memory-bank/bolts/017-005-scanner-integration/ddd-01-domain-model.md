---
stage: model
bolt: 017-005-scanner-integration
created: 2026-12-22T18:00:00Z
---

## Static Model: scan intake and classification

### Value Objects

- **`RawScan`**: payload and timestamp. **Unclassified** — a real scanner returns
  only a string.
- **`ScannedId`**: a **discriminated union** over badge / batch / dyestuff /
  container. Typed so the compiler prevents a container id satisfying a batch
  parameter.
- **`ScanFormat`**: kind plus pattern, held as **configuration**.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| N-1 | Identifiers are **typed**, not bare strings | Removes a class of confusion bug at compile time |
| N-2 | Rejection names the **actual** kind | "Not recognised" is useless at a scale |
| N-3 | Formats are **configuration** | FCI label formats are unknown (pin Q18) |
| N-4 | Precedence is deterministic | A payload matching two patterns must resolve the same way every time |
| N-5 | Dyestuff matching keys on **`code`**, never the id prefix | The seed data makes this concrete and dangerous |
| N-6 | Scan payloads are **never logged** | A badge id is an authentication factor |
