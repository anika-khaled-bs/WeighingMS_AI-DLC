---
stage: implement
bolt: 006-002-dummy-integrations
created: 2026-12-22T14:10:00Z
---

## Implementation Walkthrough: Scanner and Printer

### Decisions taken during implementation

**A disconnected scanner refuses rather than silently dropping.** The station must be
able to tell *no scan happened* from *the scanner is dead* — that distinction is the
whole of FR-33. HTTP 503 for a dead device, 400 for a bad payload.

**Payload validation runs before the connection check in the printer.** A malformed
payload is reported as such even while the printer is down, so a developer error is
not masked by a device error.

**Reprints stay individually observable.** Two jobs for one ticket is normal after a
printer fault; collapsing them by ticket id would hide the reprint, which is exactly
what an auditor would ask about.

**A scan with no subscriber is dropped, not queued.** Queueing would make it fire
later against unrelated UI state.

**The payload never reaches a log line.** A badge id is an authentication factor
(`coding-standards.md`). The scan route returns it to the caller but logs nothing.

### Deliberate non-features

The printer accepts ZPL, ESC/POS and plain text alike, with a test asserting all
three. The real printer is unspecified, so validating a particular language would be
inventing a requirement.

### Scope note

Fault injection over HTTP belongs to bolt `007`. Both models expose `setConnected`;
the control surface comes next.
