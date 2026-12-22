# Step 24 — The overshoot decision

Workbook Step 24 required a human decision on over-dose behaviour. FR-22 was left
deliberately unspecified at Checkpoint 2 for this reason, and the question was
carried as a named open item through Checkpoints 3 and 4 rather than being settled
quietly during implementation.

**Two questions were open. One is now decided; one is not.**

---

## Question 1 — surplus arithmetic · **DECIDED (D-13)**

### The conflict

| Source | Formula | Yellow RGB at 96.4 g |
|---|---|---|
| **Prototype** line 771 | `actual − target` | **2.4 g** |
| **Brief §16** | above the *tolerance maximum*, i.e. `actual − (target + tolerance)` | **1.9 g** |

Both are defensible, and they put different numbers in front of the operator.

### Decision

**`above-tolerance-max` — the brief's reading.** Surplus is the amount above the
*acceptable maximum*, not above target.

### Why

The decisive case is not the overshoot itself — both conventions agree there is
one. It is a reading **inside tolerance but above target**:

| Reading | State | `above-tolerance-max` | `above-target` |
|---|---|---|---|
| 94.2 g | **Acceptable** | 0.0 g | 0.2 g |
| 94.4 g | **Acceptable** | 0.0 g | 0.4 g |
| 94.5 g | Acceptable (bound inclusive) | 0.0 g | 0.5 g |
| 96.4 g | Over tolerance | **1.9 g** | 2.4 g |

Under the prototype's reading, a weighing the station has just **accepted** still
reports a surplus. That is noise on a screen the operator is reading at arm's
length, and it invites the question "if it's acceptable, why is it telling me I'm
over?".

Two further points supported the brief:

1. **The prototype's surplus panel is static markup that never recalculates**
   (Finding 10.4). Its numbers are drawn, not computed, so there is no evidence the
   `actual − target` form was an intentional specification rather than whatever was
   convenient to write in a mock-up.
2. **Precedence was already set.** At Checkpoint 2 the same brief-over-prototype
   precedence resolved the tare question, where the prototype carries a `tare` field
   its readout never subtracts.

### Implementation

`SURPLUS_CONVENTION` in `packages/shared/src/weighing-math.ts`. Both conventions
remain implemented and tested, so the decision is reversible by changing one
constant — the reversal would be a decision, not a rewrite.

The over-dose **state** is independent of this: `isOverTolerance` compares against
the band maximum and both conventions agree on it. That separation is why bolts
`030`–`031` were never blocked by this question — only the displayed figure was.

---

## Question 2 — compensation (A-08) · **STILL OPEN**

### What the prototype shows

A compensation table suggesting rescaled quantities for the remaining components
after an overshoot. Its two rows fit a flat **+2.6 %** rescale:

```
24.000 × 1.026 = 24.624
 9.600 × 1.026 =  9.850
```

### Why it is not built

**That shape is inferred from two literals in static markup that never
recalculates.** Two data points fit infinitely many rules; +2.6 % is the simplest,
not the demonstrated one.

More importantly, this is **not a software decision**. Rescaling the remaining
components to match an overshoot changes the ratio of the recipe, and therefore
**changes the shade**. Whether that is acceptable — and under what tolerance, and
with whose authority — is a process question for FCI's colourists.

The brief itself flags A-08 as *"the most likely misunderstanding in the
document"*, which is why it was excluded from the assumptions at Checkpoint 1
rather than carried.

### Current behaviour

The station **reports the surplus and refuses confirmation**. It suggests nothing.
An operator who overshoots removes material, or a supervisor overrides with a
recorded reason (FR-23).

### What FCI needs to answer

1. Should the station suggest compensation at all, or is that a colourist's call?
2. If yes — is a proportional rescale of *remaining* components the correct model,
   or does the whole recipe need recalculating from the overshot component?
3. What tolerance applies to a compensated batch, and does it need supervisor
   authorisation?

Until then, suggesting a rescale would be inventing a requirement with a
shade-quality consequence — precisely the failure Lab Rule 2 exists to prevent.

---

## Evidence

| Artifact | Status |
|---|---|
| `STEP-24-overshoot-decision.md` | ✅ this file |
| `STEP-24-overshoot-test.png` | ⬜ screenshot of the bolt 032 test run |
| `STEP-24-overshoot-ui.png` | ⬜ screenshot of the surplus panel at 96.4 g |

Tests pinning both conventions are in `packages/shared/src/weighing-math.test.ts`
under *surplus — D-13, decided at Step 24*.
