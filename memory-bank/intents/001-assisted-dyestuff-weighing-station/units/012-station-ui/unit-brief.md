---
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
unit_type: frontend
default_bolt_type: simple-construction-bolt
phase: inception
status: complete
created: '2026-12-21T08:58:00Z'
updated: '2026-12-21T10:05:00Z'
---

# Unit Brief: Station UI

## Purpose

The operator terminal itself: all three views, the persistent shell, the live readout, and physical
function-key operation — built to be usable with gloves on, at arm's length, in a dyehouse.

Per **D-01** the prototype's CSS and design tokens are reused **verbatim**; its JavaScript logic is rewritten
from approved requirements and **never copied** (Workbook Step 20).

## Scope

### In Scope

- **View 1 · Select batch** — scan prompt, batch queue with statuses, refusal messaging
- **View 2 · Weigh** — component rail, component identity header, scale badge, three-cell readout, progress
  bar with tolerance band, status line, action buttons, surplus panel
- **View 3 · Confirm & print** — completion summary, ticket preview, print and next-batch actions
- Persistent shell — top bar with batch context and operator chip; status strip (FR-34)
- Component rail with per-component state (FR-06)
- Tolerance band rendering and its **own axis parameter** (FR-19)
- Function keys F1–F4 and full keyboard operation (FR-35)
- SSE consumption of the weight stream
- Login and supervisor step-up prompts

### Out of Scope

- **Every business rule.** Boundary B5 — the browser holds none
- Tolerance evaluation, confirmation gating, progression — all server-side
- The demo harness from the prototype: screen switcher, simulate buttons, notes, question pins, footer

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-06 | Render the component rail with per-component state | Must |
| FR-19 | Display the tolerance band | Must |
| FR-34 | Display peripheral and integration status continuously | Must |
| FR-35 | Function-key operation | Must |

Renders, but does not own: FR-01, FR-03, FR-04, FR-13, FR-15, FR-16, FR-17, FR-20, FR-21, FR-30, FR-32.

---

## Domain Concepts

Holds **no domain**. It renders projections supplied by the backend units.

### Key View Models

| View model | Source unit | Contents |
|---|---|---|
| `QueueView` | 007 | Batches, statuses, eligibility and refusal reasons |
| `BatchContextView` | 007 | Batch · order · machine · shade |
| `ComponentRailView` | 008 + 009 | Components, targets, per-component state, actuals |
| `WeighView` | 009 + 004 | Live value, zone, target, remaining, band bounds, axis max, status text |
| `CompletionView` | 007 + 009 | Summary rows, total dispensed, elapsed, write-back state |
| `StatusStripView` | 003, 004, 005, 011 | Per-device health, link state, pending sync count, language, clock |
| `SessionView` | 006 | Operator, role, step-up state |

---

## Story Summary

| Metric | Count |
|--------|-------|
| **Total Stories** | **9** |
| Must | 9 |
| Should | 0 |
| Could | 0 |

### Stories

- [ ] **001-station-shell** — a consistent frame around every screen showing my batch and my name — *Must* — ✅ GENERATED
- [ ] **002-status-strip** — the health of every device and link shown continuously — *Must* — ✅ GENERATED
- [ ] **003-login-screen** — to log in at the station with gloves on — *Must* — ✅ GENERATED
- [ ] **004-batch-queue-view** — view 1 to show the batch queue and let me start a job — *Must* — ✅ GENERATED
- [ ] **005-component-rail** — the whole component list visible with my progress through it — *Must* — ✅ GENERATED
- [ ] **006-weigh-readout** — the live weight, target and still-to-weigh large and updating as I pour — *Must* — ✅ GENERATED
- [ ] **007-tolerance-band** — the acceptable range drawn on the progress bar — *Must* — ✅ GENERATED
- [ ] **008-completion-view** — a summary of the finished batch with its ticket — *Must* — ✅ GENERATED
- [ ] **009-function-keys-and-touch** — the main actions on physical function keys and on targets I can hit with gloves — *Must* — ✅ GENERATED

---

## Dependencies

### Depends On

**All backend units** — 001 (formatting), 003, 004, 005, 006, 007, 008, 009, 010, 011.

### Depended By

*None.* Terminal node.

### External Dependencies

None directly; all external systems are reached through backend adapters.

---

## Technical Context

### Suggested Technology

React + Vite. Plain CSS reusing the prototype's `--hmi-*` token set. `EventSource` for the weight stream.
No component library — the prototype's HMI styling is the design, and a library would fight it.

### Integration Points

| Integration | Type | Protocol |
|-------------|------|----------|
| Station API | API | HTTP JSON |
| Weight stream | Stream | **SSE** |

### Data Storage

None. No business state in the browser; view state only.

---

## Constraints

- **Rule 5 — no scenario data in any UI component.** Everything comes over HTTP from the APIs. Not one seed
  value is hard-coded.
- **D-01** — CSS and tokens reused verbatim; JavaScript logic rewritten from requirements.
- **NFR-07** — minimum **15 mm** touch targets, for gloved hands.
- **NFR-08** — the live weight must be legible at **1.5 m**.
- **NFR-01** — displayed value lags the source by ≤200 ms; render must not become the bottleneck.
- **NFR-11** — all operator-facing text externalised; English for this build.
- The progress bar's axis maximum is a **presentation parameter derived per component**, *not* scale capacity
  (Finding 10.5). Using capacity would make Yellow RGB's ±0.5 g band span 0.03% of the axis and vanish.
- The `near` zone is a **colour cue only** — it must not affect any control's enabled state (Finding 4.2).
- Confirmation is gated by the server's answer, not by a locally computed zone.
- `QUEUED` batches are shown as **visible but refused**, never hidden: the operator should see work coming
  without being able to start it early.

---

## Success Criteria

### Functional

- [ ] All three views render against live APIs with **zero hard-coded scenario data**
- [ ] Component rail shows done / active / pending states and updates as the batch progresses
- [ ] Live weight updates smoothly from the SSE stream; zone colour changes at the correct boundaries
- [ ] Tolerance band and target line are visible and correctly positioned for **every** seed component,
      including Yellow RGB at ±0.5 g
- [ ] Confirm is enabled only when the server reports the reading confirmable
- [ ] F1–F4 perform their labelled actions
- [ ] Status strip reflects real device health, including injected faults
- [ ] Selecting a `QUEUED` batch shows a refusal with its reason

### Non-Functional

- [ ] Measured end-to-end weight lag ≤200 ms at the 95th percentile
- [ ] Every interactive target ≥15 mm
- [ ] Visual comparison against the prototype passes at Workbook Step 28

### Quality

- [ ] Playwright coverage of the full happy path and the overshoot path
- [ ] No business rule is reachable in client code
- [ ] Code reviewed and approved

---

## Bolt Suggestions

| Bolt | Type | Objective |
|------|------|-----------|
| bolt-012-1 | Simple | Shell, design tokens, routing, status strip |
| bolt-012-2 | Simple | View 1 — batch queue, scan prompt, refusal messaging |
| bolt-012-3 | Simple | View 2 — rail, readout, progress bar with band, status line |
| bolt-012-4 | Simple | SSE weight consumption and zone rendering |
| bolt-012-5 | Simple | View 3 — completion summary and ticket preview |
| bolt-012-6 | Simple | Function keys, touch targets, accessibility |

---

## Notes

Four behaviours in this unit have **no reference implementation in the prototype** and must come from
requirements rather than from the UI:

1. **Batch selection** — the queue is unwired markup; no row has a click handler (Finding 2.1)
2. **Function keys** — labels only; there is no `keydown` listener anywhere in the file (Finding 3.1)
3. **Printing and next-batch** — the view-3 buttons have no listeners at all
4. **Login and step-up** — no login exists in the prototype

Two more are traps rather than gaps. The prototype's **surplus panel content is static markup** with
hard-coded numbers that never recalculate (Finding 10.4) — it must be driven by the server's response, not
reproduced. And **`Quit` is bound to the same `reset()` as `Re-tare`** (Finding 3.2), so the prototype does
not say what quitting means; unit 009 defines it and this unit renders that definition.

Built **last** deliberately, so it is wired to real endpoints from its first commit and never to a fixture
that would have to be removed later.
