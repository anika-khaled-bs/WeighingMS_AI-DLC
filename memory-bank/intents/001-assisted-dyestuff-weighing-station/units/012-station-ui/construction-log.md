---
unit: 012-station-ui
intent: 001-assisted-dyestuff-weighing-station
created: 2026-12-21T10:30:00Z
last_updated: 2026-12-22T12:50:09Z
---

# Construction Log: 012-station-ui

> Reconstructed from the bolt records by `scripts/build-construction-logs.mjs`.
> The schema defines one log per unit; only `001-weighing-kernel` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: 7 bolts planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave**: 5

| Bolt ID | Stories | Type |
|---------|---------|------|
| `039-012-station-ui` | `001-station-shell`, `002-status-strip` | Simple |
| `040-012-station-ui` | `003-login-screen` | Simple |
| `041-012-station-ui` | `004-batch-queue-view` | Simple |
| `042-012-station-ui` | `005-component-rail` | Simple |
| `043-012-station-ui` | `006-weigh-readout`, `007-tolerance-band` | Simple |
| `044-012-station-ui` | `008-completion-view` | Simple |
| `045-012-station-ui` | `009-function-keys-and-touch` | Simple |

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
| `039-012-station-ui` | 2 | ✅ completed | - |
| `040-012-station-ui` | 1 | ✅ completed | - |
| `041-012-station-ui` | 1 | ✅ completed | - |
| `042-012-station-ui` | 1 | ✅ completed | - |
| `043-012-station-ui` | 2 | ✅ completed | - |
| `044-012-station-ui` | 1 | ✅ completed | - |
| `045-012-station-ui` | 1 | ✅ completed | - |

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
| `039-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |
| `040-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |
| `041-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |
| `042-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |
| `043-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |
| `044-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |
| `045-012-station-ui` | Simple | Implementation Plan → Implement → Test | 2026-12-22T12:50:09Z |

## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | 7/7 |
| Bolts recording a `test` stage | 7/7 |
| Bolts whose `completed` precedes `started` | 0/7 |
| Bolts with reconstructed timestamps | 7/7 |

`completed` came from `bolt-complete.cjs` and is real. `started` and the
per-stage times were originally hand-written and invented — they ran backwards in
43 of 45 bolts — so they were rebuilt from evidence only: a bolt cannot start
before it was planned, nor before its predecessor finished, and every stage
finished no later than the bolt did.

Those are **bounds, not measurements**, and the bolts carrying them are marked
`timestamps_reconstructed: true`. The true per-stage times are gone; inventing
replacements would have repeated the mistake that lost them.

## Execution Summary

| Metric | Value |
|--------|-------|
| Original bolts planned | 7 |
| Current bolt count | 7 |
| Bolts completed | 7 |
| Bolts in progress | 0 |
| Bolts remaining | 0 |
| Replanning events | 0 |

## Notes

The only unit with a visual prototype to work from, which made it the one most at risk of treating
drawings as requirements. The three-layer reading from Step 8 — BEHAVIOUR, MARKUP, HARNESS — is
what kept that separate, and `rule5.test.ts` enforces mechanically that no scenario value is
hard-coded into a component.

Two of this unit's bolts recorded assertions as **owed** rather than faking them: NFR-07's 15 mm
touch targets and NFR-01's render lag are both unmeasurable under jsdom, which performs no layout.
Step 28 paid both debts in a real browser.

Four defects reached Step 28 and 29 that every unit test missed, because each service worked when
tested alone. The sharpest: five bodyless POSTs that Fastify rejected before their routes ran, so
the batch was weighed, recorded, posted and audited correctly — and the station told the operator
it had failed.
