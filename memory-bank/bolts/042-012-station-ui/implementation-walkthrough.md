---
stage: implement
bolt: 042-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: component rail

Swatch colours come from the recipe's master data. Hard-coding them would be a
Rule 5 violation disguised as styling, and the Rule 5 scan covers all five seed
colours for exactly that reason.

A done component renders at reduced opacity and has no handler — reopening it
would contradict DR-02. An overridden component shows `OVR`, never a plain
actual: the rail must not make an override look like a clean completion.
