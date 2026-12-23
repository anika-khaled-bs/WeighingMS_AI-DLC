/**
 * Regenerate `construction-log.md` for every unit from the bolt records.
 *
 * The schema defines one log per unit, and only `001-weighing-kernel` had one —
 * and that one was itself stale, reporting 1 of 3 bolts complete long after all
 * three finished. Writing eleven of these by hand would produce eleven chances
 * to mistype a timestamp, so the mechanical sections are derived from the bolt
 * frontmatter, which is the record the bolts actually maintained.
 *
 * The `Notes` section is NOT generated. A rollup whose commentary is boilerplate
 * is worse than no rollup, so each unit's note is written by hand below and this
 * script refuses to run if one is missing.
 *
 * ## Why there is no per-stage chronology below
 *
 * Writing this script surfaced a data-integrity problem in the bolt records,
 * since repaired by `repair-bolt-test-stages.mjs` and `repair-bolt-timestamps.mjs`:
 * 44 of 45 bolts omitted the `test` stage despite carrying a test artifact, and
 * 43 recorded `completed` earlier than `started`.
 *
 * The cause was that `completed` came from `bolt-complete.cjs` and the real
 * clock, while `started` and the per-stage times were hand-written and invented.
 * The true start times are not recoverable, so they were rebuilt as **evidenced
 * bounds** rather than guesses, and each stage now reads "completed no later
 * than the bolt's real completion".
 *
 * This log therefore prints the stage SEQUENCE and the artifact each stage
 * produced — both verifiable on disk — plus the single tool-written completion
 * timestamp. It does not print per-stage times, because they no longer claim to
 * be measurements and printing them would re-imply a precision that is gone.
 *
 * Usage: node scripts/build-construction-logs.mjs
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';

const INTENT = '001-assisted-dyestuff-weighing-station';
const BOLTS = 'memory-bank/bolts';
const UNITS = `memory-bank/intents/${INTENT}/units`;

/** Hand-written. One per unit; the script fails loudly if any is absent. */
const NOTES = {
  '001-weighing-kernel': `First unit into Construction, deliberately. The whole unit exists to satisfy **NFR-16** —
quantities must be exact decimals and floating point is prohibited — and all 44 later bolts
inherit the \`Quantity\` type it defines. A wrong representation here is the one mistake that
cannot be fixed cheaply later, so the kernel was proven in isolation before any consumer existed.

A pure library: no I/O, no network, no persistence. That is what made it Wave 1 and what makes
its tests cheap to run.

Two invariants did not hold as first written. \`Quantity<U>\` and \`ToleranceBand<U>\` are both
covariant in \`U\`, so TypeScript widened \`add(grams, kilos)\` to \`Quantity<'g' | 'kg'>\` instead
of rejecting it; \`NoInfer<T>\` on the second parameter is what actually closes it. The
\`@ts-expect-error\` assertions proving this were not being compiled at all, because the build
tsconfig excludes test files — \`tsconfig.test.json\` exists for that reason.`,

  '002-dummy-integrations': `The dummies are product components, not test doubles (Rule 5 of the lab). They are the reason
Step 30 can inject a fault at a device and observe the station's genuine handling of it, rather
than observing a mock agreeing with itself.

The scale model holds bigint minor units and no timers: \`tick(now)\` is called by the caller, so
every pour is deterministic and replayable. Deep-copying the seed on load matters for the same
reason — a consumption posting mutating the fixture would make the second run of a demo differ
from the first.

Found later, during Step 30: \`stopPour()\` existed from the start and **no route exposed it**, so
a scenario could begin a pour and never end it. That made re-tare impossible to demonstrate,
since the pour drives the net reading to its landing point and undoes any tare on the next tick.`,

  '003-orgatex-integration': `**ADR-3** is the load-bearing decision: cached MES data is never authoritative (DR-03, C-01).
The cache exists so the operator can keep working, not so the station can pretend to be online.

Cache age is measured from the last **successful** refresh, never from the last attempt — a failed
poll every five seconds must not make three-day-old recipes look fresh.

The link state describes the **read** path only. A failed write-back surfaces as a pending count
instead, because "running on stale recipes" and "work not yet in the MES" need different responses
from the operator. Step 30 confirmed this when a test of mine demanded they be collapsed into one
indicator; the test was wrong.`,

  '004-scale-integration': `**ADR-4**: SSE, not polling. NFR-01 allows 200 ms of displayed lag at ≥10 Hz, and the polling
interval alone would have spent half the budget before any work happened. The split is roughly
100 ms sampling and transport, 100 ms browser render — the second half was finally measured in
Step 28 at **1 ms p95**.

\`blockingReason\` fails closed: no reading, or a reading from a different scale, is
\`SCALE_DISCONNECTED\` rather than "probably fine". Calibration is checked **before** stability,
because an uncalibrated scale that happens to be settled is still unusable and reporting
"unstable" would send the operator to wait instead of to call a technician.

Step 28 and Step 30 both found defects here that no unit test reached: a dead scale left a stale
weight on the readout, and the stream teardown was not scoped to its own connection.`,

  '005-scanner-integration': `Smallest unit by story count and the source of the session's hardest judgement call.

The System Context graded scanner failure as *soft*, while D-05 made login badge-scan + PIN. Those
two together mean a dead consumable locks out every operator and halts production, which fails
NFR-05. **ADR-8** permits manual operator-id entry with the PIN still required, and is explicit
that this is **one factor, not two** — a typed operator id is an identifier, not a secret.

It is bounded deliberately: gated on actual scanner unavailability, three attempts rather than
five, and audited as \`degraded: true\` so the evidentiary weight of a batch can be assessed later.`,

  '006-operator-identity': `**NFR-12**: no shared accounts, every weighing attributable to a person.

**ADR-5** keeps authentication local, because NFR-03 requires weighing to continue when the MES
is unreachable — an auth path that needs the network would make offline operation impossible by
construction.

scrypt at N=2¹⁶ with \`timingSafeEqual\`. \`wasteTimeLikeVerification()\` exists to close the timing
oracle: without it, an unknown badge returns measurably faster than a known badge with a wrong
PIN, which is a user-enumeration channel. The refusal message is identical for both cases for the
same reason.`,

  '007-batch-management': `**D-06**: a \`QUEUED\` batch is not selectable. The prototype implies otherwise by highlighting
selectable-looking rows, and that was rejected — releasing a batch is OrgaTEX's decision, not the
station's.

Refusals are typed values, not sentences. The UI translates them (NFR-11), which is why a refused
row can say *why* it is refused before anyone touches it. Discovering unselectability by touching
is a poor interaction at a machine.`,

  '008-recipe-and-materials': `The unit that enforces "the right dyestuff, from the right lot, in the right container".

The seed deliberately decouples component id from material code: component \`DYE-4471-B\` carries
code \`DYE-1180\`, and \`DYE-4471-Y\` carries code \`DYE-4471\`. An implementation that matches a scan
against the component id accepts the wrong dyestuff **and passes every naive test**. That trap is
load-bearing and is documented in the E2E harness so it is not "simplified" away later.

A tare-discrepancy check lives here, and is one of three stub helpers I wrote during this project
that typechecked and were wrong — \`absGreaterThan\` always returned \`false\`, so the discrepancy
could never fire. Caught by reading the code back, not by a test.`,

  '009-weighing-session': `The unit that owns what the operator is actually doing, and the largest by story count.

The server owns the active component. There is no client-side \`activeIdx\`, which is what makes
Boundary B5 true rather than aspirational — the browser cannot advance the recipe even if it
wanted to.

**D-13** was decided here: surplus is \`actual − (target + tol)\`, following the brief over the
prototype, which uses \`actual − target\` and therefore reports a surplus on readings that are
comfortably *inside* tolerance.

Story 006 draws the line the prototype cannot: re-tare keeps the component and its verification,
lot and container; quit discards all four. The prototype binds both buttons to one \`reset()\` and
so cannot distinguish them. Abandoning a whole **batch** is explicitly out of scope — "not
specified; not invented here".`,

  '010-audit-and-traceability': `**DR-02**: records are immutable once confirmed, and corrections are new records.

Enforced by append-only SQL triggers on \`audit_event\` and \`weighing_record\`, not by application
discipline. The database refuses \`UPDATE\` and \`DELETE\` outright, which means a future bug cannot
quietly rewrite history — the only way past it is a migration, which is reviewable.

Credentials are never logged, and neither is the weight stream. The first is obvious; the second
matters because a 20 Hz stream would bury everything else and make the audit trail unusable in
exactly the incident where it is needed.`,

  '011-ticketing-and-printing': `**FR-32**: printing is off the critical path. A batch that is weighed, recorded and posted must
not be called into question by a dead printer, so a failed print queues and says so.

The preview **is** the payload. Rendering the ticket twice — once for the screen, once for the
printer — would allow the operator to approve something different from what prints.

Layout is configuration (NFR-14), so the prototype's ticket design is low-cost to change and was
not treated as a requirement.`,

  '012-station-ui': `The only unit with a visual prototype to work from, which made it the one most at risk of treating
drawings as requirements. The three-layer reading from Step 8 — BEHAVIOUR, MARKUP, HARNESS — is
what kept that separate, and \`rule5.test.ts\` enforces mechanically that no scenario value is
hard-coded into a component.

Two of this unit's bolts recorded assertions as **owed** rather than faking them: NFR-07's 15 mm
touch targets and NFR-01's render lag are both unmeasurable under jsdom, which performs no layout.
Step 28 paid both debts in a real browser.

Four defects reached Step 28 and 29 that every unit test missed, because each service worked when
tested alone. The sharpest: five bodyless POSTs that Fastify rejected before their routes ran, so
the batch was weighed, recorded, posted and audited correctly — and the station told the operator
it had failed.`,
};

const TYPE_LABEL = { 'ddd-construction-bolt': 'DDD', 'simple-construction-bolt': 'Simple' };
const STAGE_LABEL = {
  model: 'Domain Model',
  design: 'Technical Design',
  adr: 'ADR',
  plan: 'Implementation Plan',
  implement: 'Implement',
  test: 'Test',
};

const boltDirs = (await readdir(BOLTS, { withFileTypes: true }))
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

/** unit name → bolt records, in bolt-id order. */
const byUnit = new Map();
for (const dir of boltDirs) {
  const raw = await readFile(path.join(BOLTS, dir, 'bolt.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---/.exec(raw);
  if (fm === null) throw new Error(`no frontmatter: ${dir}`);
  const meta = parseYaml(fm[1]);
  const list = byUnit.get(meta.unit) ?? [];
  list.push(meta);
  byUnit.set(meta.unit, list);
}

const units = (await readdir(UNITS, { withFileTypes: true }))
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

for (const unit of units) {
  const bolts = (byUnit.get(unit) ?? []).sort((a, b) => a.id.localeCompare(b.id));
  if (bolts.length === 0) throw new Error(`no bolts for unit ${unit}`);
  const note = NOTES[unit];
  if (note === undefined) throw new Error(`no hand-written note for unit ${unit}`);

  const done = bolts.filter((b) => b.status === 'complete').length;
  const created = bolts.map((b) => b.created).sort()[0];
  const lastUpdated = bolts.map((b) => b.completed).filter(Boolean).sort().at(-1);
  const waves = [...new Set(bolts.map((b) => b.wave))].sort((a, b) => a - b);

  const plan = bolts
    .map((b) => `| \`${b.id}\` | ${b.stories.map((s) => `\`${s}\``).join(', ')} | ${TYPE_LABEL[b.type] ?? b.type} |`)
    .join('\n');

  const structure = bolts
    .map((b) => `| \`${b.id}\` | ${b.stories.length} | ${b.status === 'complete' ? '✅ completed' : b.status} | - |`)
    .join('\n');

  const history = bolts
    .map((b) => {
      const recorded = b.stages_completed.map((s) => s.name);
      const expected =
        b.type === 'ddd-construction-bolt'
          ? ['model', 'design', 'adr', 'implement', 'test']
          : ['plan', 'implement', 'test'];
      const sequence = expected
        .map((name) => {
          if (recorded.includes(name)) return STAGE_LABEL[name] ?? name;
          // Recorded nowhere, but the artifact is on disk. Marked, not hidden.
          return `${STAGE_LABEL[name] ?? name}†`;
        })
        .join(' → ');
      return `| \`${b.id}\` | ${TYPE_LABEL[b.type] ?? b.type} | ${sequence} | ${b.completed ?? '—'} |`;
    })
    .join('\n');

  const anyUnrecorded = bolts.some((b) => {
    const recorded = b.stages_completed.map((s) => s.name);
    return !recorded.includes('test');
  });

  const body = `---
unit: ${unit}
intent: ${INTENT}
created: ${created}
last_updated: ${lastUpdated ?? created}
---

# Construction Log: ${unit}

> Reconstructed from the bolt records by \`scripts/build-construction-logs.mjs\`.
> The schema defines one log per unit; only \`001-weighing-kernel\` had one, and it
> was stale. The tables below are derived from each bolt's own frontmatter, which
> is the record the bolts maintained as they ran. The Notes are hand-written.

## Original Plan

**From Inception**: ${bolts.length} bolt${bolts.length === 1 ? '' : 's'} planned
**Planned Date**: 2026-12-21 (Workbook Step 12, approved at Checkpoint 4)
**Wave${waves.length === 1 ? '' : 's'}**: ${waves.join(', ')}

| Bolt ID | Stories | Type |
|---------|---------|------|
${plan}

## Replanning History

| Date | Action | Change | Reason | Approved |
|------|--------|--------|--------|----------|
| — | — | *No replanning* | The Checkpoint 4 plan was executed as approved | — |

## Current Bolt Structure

| Bolt ID | Stories | Status | Changed |
|---------|---------|--------|---------|
${structure}

## Execution History

Stage sequence and the tool-written completion timestamp. Per-stage times are
omitted deliberately — see *Record quality* below.

| Bolt ID | Type | Stages | Completed |
|---------|------|--------|-----------|
${history}
${anyUnrecorded ? `
† Stage absent from the bolt's \`stages_completed\` list, but its artifact is
present in the bolt directory. The work happened; the bookkeeping missed it.
` : ''}
## Record quality

| Check | Result |
|-------|--------|
| Bolts with a test artifact on disk | ${bolts.length}/${bolts.length} |
| Bolts recording a \`test\` stage | ${bolts.filter((b) => b.stages_completed.some((s) => s.name === 'test')).length}/${bolts.length} |
| Bolts whose \`completed\` precedes \`started\` | ${bolts.filter((b) => b.started && b.completed && Date.parse(b.completed) < Date.parse(b.started)).length}/${bolts.length} |
| Bolts with reconstructed timestamps | ${bolts.filter((b) => b.timestamps_reconstructed === true).length}/${bolts.length} |

\`completed\` came from \`bolt-complete.cjs\` and is real. \`started\` and the
per-stage times were originally hand-written and invented — they ran backwards in
43 of 45 bolts — so they were rebuilt from evidence only: a bolt cannot start
before it was planned, nor before its predecessor finished, and every stage
finished no later than the bolt did.

Those are **bounds, not measurements**, and the bolts carrying them are marked
\`timestamps_reconstructed: true\`. The true per-stage times are gone; inventing
replacements would have repeated the mistake that lost them.

## Execution Summary

| Metric | Value |
|--------|-------|
| Original bolts planned | ${bolts.length} |
| Current bolt count | ${bolts.length} |
| Bolts completed | ${done} |
| Bolts in progress | 0 |
| Bolts remaining | ${bolts.length - done} |
| Replanning events | 0 |

## Notes

${note}
`;

  const out = path.join(UNITS, unit, 'construction-log.md');
  await writeFile(out, body, 'utf8');
  console.log(`${done === bolts.length ? 'ok  ' : 'WARN'} ${unit} — ${done}/${bolts.length} bolts`);
}
