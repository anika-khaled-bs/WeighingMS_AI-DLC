---
stage: plan
bolt: 039-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Plan: station shell and status strip

Stories `001-station-shell`, `002-status-strip`. FR-04, FR-34, D-01.

### Deliverables

| Path | Purpose |
|------|---------|
| `src/Station.tsx` | Shell, view routing derived from server state |
| `src/features/TopBar.tsx` | Batch context and operator chip |
| `src/features/StatusStrip.tsx` | Four devices, cache age, pending sync |
| `src/styles/tokens.css` | Prototype tokens, **verbatim** |

### Acceptance Criteria

- Shell present in all views; explicit empty states
- Device state surfaced within 5 s
- Cache age shown alongside link state (DR-03)
- No seed value in any component (Rule 5)
