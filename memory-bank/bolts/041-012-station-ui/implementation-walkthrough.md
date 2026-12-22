---
stage: implement
bolt: 041-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: batch queue view

In the prototype the queue is **unwired markup** — no row has a click handler
(Finding 2.1) — so all interaction here is new.

A refused row is `disabled`, dashed-bordered and dimmed, so it reads as refused
before it is touched. Discovering it by touching is a poor interaction at a
machine.

Refusal reasons arrive as **typed values** and are translated in the UI (NFR-11).
On a refusal the queue reloads, because the status may have changed upstream
since the render.
