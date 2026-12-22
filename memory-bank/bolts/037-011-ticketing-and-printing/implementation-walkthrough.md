---
stage: implement
bolt: 037-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Implementation Walkthrough: configurable layout

### The barcode, and why the open item does not block

The prototype's barcode **encodes nothing** — 52 bars from a linear-congruential
generator, drawn purely for appearance (lines 848-856). What the real one should
carry, and in what symbology, is unanswered.

Expressed as a template over ticket fields, so answering it later is a
configuration change — which is also exactly what NFR-14 asks for. The open item
therefore costs nothing to leave open.
