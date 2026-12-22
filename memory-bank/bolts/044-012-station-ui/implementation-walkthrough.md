---
stage: implement
bolt: 044-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: completion view

Neither Print nor Next batch has a listener in the prototype; both are built from
requirements.

**The preview is the server's rendered payload**, returned by `/api/batches/complete`
and displayed verbatim. Rendering a second preview in the browser is how a preview
becomes a lie.

*Recorded locally* and *accepted by OrgaTEX* are shown as **different states**.
Conflating them would hide an unsynced batch from the operator, and the pending
count is surfaced for that reason.
