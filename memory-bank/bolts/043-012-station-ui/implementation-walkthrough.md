---
stage: implement
bolt: 043-012-station-ui
created: 2026-12-22T23:40:00Z
---

## Implementation Walkthrough: readout and tolerance band

### The axis maximum

Finding 10.5, and the most consequential detail in this bolt. On a 3 kg capacity
axis, Yellow RGB's ±0.5 g band spans **0.03% of the bar** and disappears. The
server supplies `axisMax` per component; this component never reaches for
capacity.

### No value means no value

When the server sends `liveQty: null` the readout shows `— — —` in red, not the
last number. **A stale value on a large, confident readout is worse than none**:
the operator trusts it.

### Render budget

`Readout` and `ToleranceBar` are `memo`'d. At 20 Hz, re-rendering the whole weigh
view per sample would spend the render half of the NFR-01 budget on work nobody
can see.

The p95 render lag is now **computed and displayed** (`data-testid="render-lag"`),
over a bounded 200-sample window, recomputed every 20 frames rather than per
sample — sorting on every frame would itself spend the budget being measured.

The first implementation collected samples into a ref that **nothing ever read**:
dead code pretending to be a measurement, and an unbounded array over a long
batch. Fixed.

### Geometry is not quantity

`ToleranceBar` is the only file permitted to call `parseFloat`, and the B5 guard
enforces that. Bar percentages are geometry; `coding-standards.md` is explicit
that pixel values and ratios are ordinary numbers.
