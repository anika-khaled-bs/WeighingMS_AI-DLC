# Step 33 — Final validation

> The question is not "did the AI finish?" It is **"did we build the product we intended
> to build?"**

This is my assessment against the Workbook's five sources. It is **not** the sign-off —
Rule 3 reserves that for the human. What follows is the case, stated so it can be
disagreed with.

---

## 1 · Product Brief — does it solve the defined problem?

The brief's problem is dyestuff weighing that is **accurate, attributable and
traceable**, at a machine, by a gloved operator, without stopping when something breaks.

| Brief concern | Status |
|---|---|
| Weigh to target within tolerance | Yes — four-zone evaluation, confirmation refused outside the band |
| Attributable to a person | Yes — badge + PIN, no shared accounts, every record carries the operator |
| Traceable afterwards | Yes — immutable records, append-only audit, any batch reconstructible |
| Keeps working when the MES is down | Yes — local SQLite, local auth, queued postings |
| Keeps working when a device dies | Yes — scale, scanner and printer failures are all handled distinctly |

**Qualification.** The brief is a *draft* — it states "nothing in this document has been
confirmed by FCI" and carries 41 unresolved commercial questions. This product solves the
problem **as the brief describes it**. Where the brief is silent I recorded a decision
(D-01 … D-13, ADR-1 … ADR-8) rather than guessing silently, and where a decision could
not be grounded I did not build the feature. Surplus compensation is the clearest case:
it is the brief's highest-risk assumption, Q25 is unanswered, and so it is absent rather
than invented.

## 2 · UI/UX — does it reproduce the intended experience?

Yes, with three deliberate departures, each with a recorded decision behind it.

Step 8 read the prototype as three layers — BEHAVIOUR, MARKUP, HARNESS — and recorded 20
findings. [Step 28's validation.md](STEP-28-ui-validation/validation.md) closes every one.

- Every BEHAVIOUR-layer element is reproduced or deliberately superseded.
- No MARKUP-layer element was treated as a requirement. The prototype's compensation
  table is static markup computed by nothing; reproducing it would have shipped a lie.
- No HARNESS-layer element survived. The weight ramp is a real device stream; the total
  is computed from real records.

The three numbers that differ — total, surplus, tolerance derivation — differ because of
Rule 5, **D-13** and **ADR-6** respectively.

**The honest weakness.** The prototype is the *only* UX reference available. There has
been no operator in front of this, no gloved-hands trial, no dyehouse lighting. NFR-07 is
asserted at 15 mm because that is what the requirement says, not because anyone has
confirmed 15 mm is enough for *these* gloves. That is a real gap and no amount of testing
closes it.

## 3 · Requirements — does every approved requirement have an implementation?

FR-01 … FR-35 and NFR-01 … NFR-16, all traced through 12 units, 62 stories and 45 bolts.
The mapping is in [FINAL-EVIDENCE.md](../../FINAL-EVIDENCE.md).

Two requirements are **partially** satisfied, and should be read as such:

- **FR-14 (calibration)** — the *blocker* is implemented and tested: an uncalibrated
  scale refuses to weigh and names the remedy. The *remediation workflow* is not built,
  because the prototype defines none (Finding 10.7) and Q-P18 is unanswered.
- **NFR-11 (localisation)** — text is externalised, but with one locale there is nothing
  to validate the externalisation against.

## 4 · Acceptance criteria — can every important behaviour be demonstrated?

Yes. [Step 35's demonstration](STEP-35-demonstration/) runs all seven parts in one
continuous pass: queue → batch → recipe → both scales → blocked then unblocked
confirmation → completion → OrgaTEX write-back → ticket.

The write-back and the ticket are read back **from the dummy devices**, not from the
station. A station that believes it posted is not evidence that anything arrived — which
is exactly the distinction defect 4 turned on.

## 5 · Tests — can the behaviour be proven automatically?

```
573 unit tests · 18 end-to-end · lint=0 typecheck=0 unit=0 (by exit code)
```

The end-to-end suite runs against the real stack with no mocks, repeated with no flakes.

**What the tests do not prove.** Three things, stated plainly:

1. **The dummies are my own work.** They are faithful to the brief as I read it, but if
   I misread the brief, the dummy and the station are wrong in the same direction and
   every test still passes. A real SETEX OrgaTEX endpoint and a real scale protocol are
   the only cure.
2. **Unit tests passed throughout while four real defects sat in the product.** Each
   service worked when tested alone. That is not an argument against unit tests; it is
   an argument that "573 passing" is not the same as "it works".
3. **Three stub helpers I wrote earlier typechecked and were wrong** — one made a tare
   discrepancy never fire, one collapsed the tolerance band to a point, one introduced a
   1000× unit error. All three were caught by reading the code back, none by a test.

---

## Assessment

**I believe this is the product the brief describes, and I can demonstrate it.**

The strongest evidence is not the passing suite — it is that end-to-end testing found
four defects that every other gate missed, that all four are fixed, and that the two
occasions where a test disagreed with the product, **the product was right** and the
record says so.

The strongest counter-argument is that nothing here has met reality: no operator, no real
MES, no real scale, no gloves. Every integration is one I built to a specification I
interpreted. That is the lab's design, and it is also the limit of what this evidence can
support.

### For the human gate

Sign-off should turn on whether you accept these, since they are where I exercised
judgement rather than followed instruction:

| # | Decision | Where |
|---|---|---|
| 1 | Tolerance stored absolute, **not** derived as 0.5% | ADR-6 |
| 2 | Surplus = `actual − (target + tol)`, following the brief over the prototype | D-13 |
| 3 | Manual credential entry is one factor, gated on real scanner failure | ADR-8 |
| 4 | Surplus compensation **not built** | P-A2 / Q25 unresolved |
| 5 | Calibration blocker built, remediation workflow not | Finding 10.7 |
| 6 | `QUEUED` batches are not selectable | D-06 |
