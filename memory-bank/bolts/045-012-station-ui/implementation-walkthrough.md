---
stage: implement
bolt: 045-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: function keys and touch targets

**The prototype has labels only — there is no `keydown` listener anywhere in the
file** (Finding 3.1). Entirely new behaviour.

Each key invokes the **same handler** as its button, so both paths meet the same
server-side authorisation. If the guard lived in the button handler, the key path
would ship unguarded — the likeliest route to an unguarded action in a product
with two input methods.

`event.repeat` is checked: a held key fires **once**. A repeating confirm would be
dangerous.

Touch minimum is a token (`--touch-min: 57px`) applied to every `button`, `input`
and `[role="button"]`, so a new control inherits it rather than needing to
remember.
