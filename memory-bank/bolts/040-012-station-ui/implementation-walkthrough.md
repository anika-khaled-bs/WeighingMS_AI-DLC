---
stage: implement
bolt: 040-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: login screen

### Security properties, deliberate

- `type="password"`, `autoComplete="off"` on both fields. **Autofill on a shared
  terminal is a credential leak**, not a convenience, and a badge id is an
  authentication factor too.
- The PIN is cleared in a `finally`, so it goes on success *and* failure. A PIN
  left in component state survives in memory and in React dev-tools.
- **One refusal message** for unknown badge and wrong PIN alike. The server
  already returns one failure value; the UI must not undo that by being helpful.
  Rate limiting is distinguished only because the operator needs to know to wait.

### The degraded path

Rendered only when the server reports `manualEntryPermitted`. The **server
re-checks live device state** on the manual login route rather than trusting the
client — the browser must not be able to assert that the scanner is broken.

The panel says plainly that an operator ID is not a secret and that the weaker
check is recorded against every weighing. An operator should know what they are
accepting.
