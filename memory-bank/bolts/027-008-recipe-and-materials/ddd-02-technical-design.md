---
stage: design
bolt: 027-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Technical Design: lot and container

Both are `MaterialGap` entries, so they gate confirmation structurally rather than by
a check someone must remember to write.

The entry method (`scan` or `manual`) is stored, not just the value — a recall needs
to know which lots were keyed by hand.
