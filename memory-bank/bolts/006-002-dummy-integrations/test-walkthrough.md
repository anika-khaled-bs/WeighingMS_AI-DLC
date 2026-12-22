---
stage: test
bolt: 006-002-dummy-integrations
created: 2026-12-22T14:15:00Z
---

## Test Report: Scanner and Printer

### Result

| Gate | Result |
|------|--------|
| Tests | **68 passed / 68** (26 new) |
| Typecheck | clean |
| Lint | clean |

### Coverage

| Area | Notable |
|------|---------|
| Scanner delivery | Payload intact; **asserted to carry only `payload` and `timestamp`**, proving it classifies nothing |
| Scanner ordering | Preserved under rapid repeats; timestamps monotonic within one millisecond |
| Scanner rejection | Empty, over-long, and **disconnected refuses rather than drops** (FR-33) |
| Scanner coverage | All nine seed payload kinds — badge, batch, five dyestuff codes, containers |
| Printer fidelity | Byte-identical round trip including ragged whitespace, over HTTP as well as in-process |
| Printer failures | Fault vs malformed payload distinguishable **even when both apply** |
| Printer reprints | Identical payload, distinct job ids |
| Printer languages | ZPL, ESC/POS and plain text all accepted |
| Reload | Clears scanner history and printer jobs |

### Gaps

- No test asserts the payload is absent from logs. The route does not log, but that
  is enforced by reading the code rather than by a test. Worth the same grep-the-log
  treatment given to the audit trail in bolt `008`
