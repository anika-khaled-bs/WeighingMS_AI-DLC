---
stage: implement
bolt: 039-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: station shell and status strip

### Which view is shown is DERIVED, not stored

No session means login; no active batch means the queue; a complete batch means
the summary. Derived from server state rather than held in component state, so a
restart lands the operator where they were (NFR-06) with nothing to get out of
step.

### The strip fails visibly

A failed status poll renders *"Station status unavailable"* rather than an empty
strip. A blank strip looks like all-healthy, which is the opposite of the truth.

### Three tones, not two

`degraded` (amber) is distinct from `bad` (red): a reachable MES returning errors
needs a different response from an absent one. Cache age is shown *alongside* the
link state, because "connected" and "serving three-day-old recipes" are different
states.

### Tokens are byte-identical

Copied from `docs/customize-weighing-station.html` lines 7-34. Keeping them exact
is what makes the Step 28 comparison meaningful rather than approximate. The
prototype's harness — screen switcher, simulate buttons, notes, question pins,
footer — is deliberately not reproduced.
