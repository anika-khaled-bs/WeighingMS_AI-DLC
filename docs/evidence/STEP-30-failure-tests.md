# Step 30 — failure scenarios

> "A functional industrial application cannot only demonstrate success."

Eleven scenarios, all automated in [`e2e/failures.spec.ts`](../../e2e/failures.spec.ts)
and run against the **real stack**.

Every fault is injected **at the dummy device**, never simulated inside the station.
That is the reason the dummies were built as real components rather than mocked (Rule 5):
a mocked failure proves the mock. A faulted device proves the station's handling of
something that has genuinely stopped answering.

```
36 passed (3.5m)      # both specs, --repeat-each=2, no flakes
```

## Results

| Scenario | Expected | Actual | Pass |
|---|---|---|---|
| Scale unavailable | Safe failure | Readout **blanks**, `live-qty` removed from the DOM, confirm disabled, "Scale not responding". Recovers without restart | ✅ |
| Scale out of calibration | Refuse, name the remedy | "Scale out of calibration — call a technician", confirm disabled | ✅ |
| OrgaTEX unavailable (read) | Defined behaviour | Queue served from cache, labelled "OrgaTEX unreachable — showing cached data from …" | ✅ |
| OrgaTEX unavailable (write-back) | Defined behaviour | Batch completes, total correct, 5 postings queued, "Pending sync 5" on the strip | ✅ |
| Printer unavailable | Defined behaviour | Ticket queued, batch stays complete and posted | ✅ |
| Over tolerance | Cannot confirm | `data-zone="over"`, confirm disabled, surplus stated per D-13 | ✅ |
| Under tolerance | Cannot confirm | `data-zone="under"`, confirm disabled, "Outside tolerance" | ✅ |
| Invalid weight (over capacity) | Refuse, do not scale | 4 kg on a 3 kg scale → "Load exceeds scale capacity", confirm disabled | ✅ |
| Re-tare | Weight reset | Net returns to `0.0 g` with 1242.4 g still on the pan; zone leaves `ok` | ✅ |
| Quit | Safe exit | Component returns to pending, all four preconditions reset, **no record written** | ✅ |
| Incomplete batch | Cannot complete | `409 INCOMPLETE` with the 4 outstanding components named | ✅ |

## Three findings worth stating plainly

Writing these tests found one gap in the product and corrected two of my own wrong
assumptions. The two wrong assumptions are the more useful record: in both cases my first
test failed, and the **product was right**.

### 1 · The dummy scale could start a pour but never stop one

`SimulatedScale.stopPour()` existed from the beginning and **no route exposed it**. A
scenario could therefore start a pour and never end it.

This made re-tare impossible to demonstrate at all. The pour drives the **net** reading to
its landing point, so a tare applied mid-pour is undone on the next tick and the reading
climbs straight back. A scale that cannot be told the operator has stopped pouring is not
a faithful dummy. Fixed by adding `DELETE /api/scales/:scaleId/pour`.

### 2 · Quit is scoped to the component, not the batch

My first test asserted that quitting returned the operator to the batch queue. It failed,
and correctly. Story 006 requires the component to return to **pending** with
verification, lot, container and tare re-established, and places abandoning a whole batch
explicitly out of scope — *"not specified; not invented here."*

So the batch stays open and the weigh view stays up. What resets is the component's
preparation — which is exactly the distinction from re-tare that the prototype cannot
express, since it binds both buttons to one `reset()` (Finding 3.2). Re-tare keeps
verification, lot and container; quit discards all four.

### 3 · The OrgaTEX link state describes the READ path only

My first test required `link` to stop reading `connected` once write-back started
failing. It failed, and the product is right.

`link` is derived from the last refresh of the batch cache (ADR-3). At the moment of the
assertion the station has not *attempted* a read since OrgaTEX died, so it has no evidence
the read path is down, and saying otherwise would be a guess presented as a status. The
failed write path is reported separately and precisely, as a pending count.

Collapsing the two into one indicator is what FR-34 exists to prevent. "Running on stale
recipes" and "work not yet in the MES" need different responses from the operator, so they
get different indicators. The assertion that matters is therefore not the internal state
string but that the operator is **told** — the `Pending sync 5` segment on the status strip.

## On test stability

Two races cost real time here, and both had the same shape: **a reading that stops
changing looks identical to a feature that does not work.**

The scale reports `zone: ok` as soon as the reading enters the tolerance band, while it is
still physically settling. A tare arriving in that window is refused `SCALE_UNSTABLE` —
correctly. One 409, and the displayed weight simply never changes again, which presents as
a broken re-tare rather than as a refused one.

Both tests now wait for **confirm to become enabled** rather than for the zone to read
`ok`. Confirm enabling means every blocker is clear, stability included, so it is the only
honest "the scale is ready" signal the UI exposes. The operator cannot pour while taring,
and the test should not either.
