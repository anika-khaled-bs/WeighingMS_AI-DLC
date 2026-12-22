---
stage: implement
bolt: 004-002-dummy-integrations
created: 2026-12-22T05:35:00Z
---

## Implementation Walkthrough: Dummy OrgaTEX

### What was built

Four endpoints per Workbook Step 16, plus three inspection endpoints that are **not**
part of the OrgaTEX contract — they exist so the write-back is demonstrable as Step 26
evidence.

### Decisions taken during implementation

**Referential integrity is enforced.** A posting for a non-existent batch or component
is rejected. A permissive dummy would hide a real class of station bug.

**Quantities sent as JSON numbers are rejected**, not coerced. `actualQty: 94.2` has
already been through IEEE-754 before it arrives; accepting it would make the station
look correct while recording a corrupted value.

**The id/code mismatch is preserved, not cleaned up.** `DYE-4471-B` carries code
`DYE-1180` while `DYE-4471-Y` carries code `DYE-4471`. Matching on the id prefix
`DYE-4471` would accept the wrong material. This is a genuine trap inherited from the
prototype and is the cheapest available proof that FR-07 verification keys on `code`.

**`axisMax` is carried separately from `scaleId`.** The progress bar's axis is a
presentation parameter, not scale capacity (Finding 10.5). On a 3 kg axis, Yellow
RGB's ±0.5 g band would span 0.03% of the bar and vanish.

**Batch statuses are varied** so FR-02 has something to refuse and D-06 is
demonstrable: `B-24188` and `B-24191` are `QUEUED`.

### Deviation from plan

`--experimental-strip-types` cannot run the source directly: Node does not remap the
`.js` specifiers that NodeNext requires in TypeScript source. The service runs from
compiled output (`pnpm build && node dist/server.js`). Scripts adjusted; no design
change.

### Scope note

The seed data for scale, scanner and printer, plus the fault-injection control surface,
belong to bolts `005`, `006` and `007`. This bolt carries only the OrgaTEX slice.
