---
stage: test
bolt: 003-001-weighing-kernel
created: 2026-12-22T15:55:00Z
---

## Test Report: scale selection and weighing arithmetic

### Result

| Gate | Result |
|------|--------|
| Tests | **134 passed / 134** (31 new) |
| Typecheck (both projects) | clean |
| Lint | clean |

### Coverage

| Invariant | Notable |
|---|---|
| **S-1** gross load | A 2900 g target fits the 3 kg scale alone, but **not** with a 214 g tare — the test that proves tare is material rather than bookkeeping |
| **S-2** inclusive capacity | Exactly 3000 g fits |
| **S-3** total and deterministic | Empty registry and no-fit return named reasons; a capacity tie resolves identically regardless of registry order |
| **S-4** calibration ignored | Selection succeeds on an uncalibrated scale; blocking is unit 004's job |
| **S-5** clamp | 96.4 g against a 94.0 g target yields `0.0`, not `−2.4` |
| **S-6 / S-7** surplus | Both conventions asserted; `isOverTolerance` asserted independent of either |

### The Step 24 decision, made concrete

The tests pin both readings so the choice is visible rather than theoretical:

| Reading | `above-tolerance-max` (brief) | `above-target` (prototype) |
|---|---|---|
| 96.4 g | **1.9 g** | **2.4 g** |
| 94.4 g — inside the band, above target | **0.0 g** | **0.4 g** |

The second row is the one worth looking at. Under the prototype's reading, a reading
**comfortably inside tolerance** still reports a surplus. That is arguably noise on
the operator's screen, and it is not obvious the prototype intended it — the panel is
static markup that never recalculates.

The default is `above-tolerance-max` (the brief's reading), on the precedence settled
at Checkpoint 2: where the brief and the prototype disagree, the brief governs. **This
is a placeholder, not the decision.**

### Consequence for bolt 032

`isOverTolerance` is deliberately separate from `surplus`, so the over-dose *state*
and confirmation refusal can be built now. Only the displayed surplus *figure* waits
on Step 24. Bolt `032` is therefore less blocked than the plan assumed.

### Unit 001 is complete

All three bolts. The kernel provides exact decimal quantities, unit-safe arithmetic,
tolerance evaluation, scale selection and the weighing arithmetic the rest of the
product consumes.
