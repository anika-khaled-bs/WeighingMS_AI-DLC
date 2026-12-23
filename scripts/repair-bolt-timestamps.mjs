/**
 * Repair the bolts whose timestamps run backwards.
 *
 * 43 of 45 bolts record `completed` EARLIER than `started`. The cause is that
 * `completed` was written by `bolt-complete.cjs` from the real clock, while
 * `started` and the per-stage times were hand-written — and invented. The
 * giveaway is their shape: `15:00:00Z`, `19:00:00Z`, `23:40:00Z`, round to the
 * minute with zero seconds, against tool-written values like `07:51:11Z`.
 *
 * ## What is actually recoverable
 *
 * The true start times are gone. What is NOT gone is the envelope each bolt must
 * have run inside, and that envelope is built from real evidence only:
 *
 * - `completed` is tool-written and real. Across the 45 bolts these span
 *   2026-12-22T05:33:48Z to 2026-12-22T12:50:09Z, and are near-monotonic in bolt
 *   order — a genuine ~7-hour construction session.
 * - Bolts ran one at a time, so a bolt cannot have started before its
 *   predecessor finished. The predecessor's real `completed` is therefore a hard
 *   lower bound.
 * - A bolt cannot have started before it was planned, so `created` is a second
 *   lower bound.
 *
 * So `started` becomes `max(created, previous bolt's completed)` — a bound
 * derived entirely from timestamps that were machine-written.
 *
 * ## What this deliberately does NOT do
 *
 * It does not interpolate per-stage times across the envelope. Spreading five
 * stages evenly between two real endpoints would manufacture exactly the kind of
 * plausible-looking precision that caused this problem. Instead every stage is
 * stamped with the bolt's real `completed`, which carries the only claim the
 * evidence supports: **this stage finished no later than this.** The stage
 * ORDER is preserved by the array, which is real and was never in doubt.
 *
 * Each repaired bolt is marked `timestamps_reconstructed: true` so no reader
 * mistakes a derived bound for a measurement.
 *
 * Bolts that are already internally consistent are left completely alone.
 *
 * Usage: node scripts/repair-bolt-timestamps.mjs [--dry-run]
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';

const BOLTS = 'memory-bank/bolts';
const dryRun = process.argv.includes('--dry-run');

const dirs = (await readdir(BOLTS, { withFileTypes: true }))
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

const bolts = [];
for (const dir of dirs) {
  const raw = await readFile(path.join(BOLTS, dir, 'bolt.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---/.exec(raw);
  if (fm === null) throw new Error(`no frontmatter: ${dir}`);
  bolts.push({ dir, raw, meta: parseYaml(fm[1]) });
}

/**
 * Predecessor order is by real completion time, not by bolt id.
 *
 * Three bolts completed out of id order. Using id order would put a lower bound
 * ahead of the upper bound for those three and produce a fresh contradiction —
 * which is the whole failure being repaired.
 */
const byCompletion = [...bolts]
  .filter((b) => typeof b.meta.completed === 'string')
  .sort((a, b) => Date.parse(a.meta.completed) - Date.parse(b.meta.completed));

const previousCompleted = new Map();
for (const [i, bolt] of byCompletion.entries()) {
  previousCompleted.set(bolt.dir, i === 0 ? undefined : byCompletion[i - 1].meta.completed);
}

const iso = (ms) => `${new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z')}`;

let repaired = 0;
let untouched = 0;

for (const { dir, raw, meta } of bolts) {
  const completed = meta.completed;
  const stages = meta.stages_completed ?? [];

  if (typeof completed !== 'string') {
    console.log(`skip  ${dir} — no completed timestamp`);
    untouched += 1;
    continue;
  }

  const completedMs = Date.parse(completed);
  const startedMs = typeof meta.started === 'string' ? Date.parse(meta.started) : NaN;
  const stagesOutside = stages.some((s) => {
    const t = Date.parse(s.completed);
    return Number.isNaN(t) || t > completedMs || (!Number.isNaN(startedMs) && t < startedMs);
  });

  if (!Number.isNaN(startedMs) && startedMs <= completedMs && !stagesOutside) {
    untouched += 1;
    continue;
  }

  // Lower bound from real evidence only.
  const prev = previousCompleted.get(dir);
  const lowerMs = Math.max(
    Date.parse(meta.created),
    prev === undefined ? Number.NEGATIVE_INFINITY : Date.parse(prev),
  );
  const newStarted = iso(Math.min(lowerMs, completedMs));

  let out = raw;

  // `started:` — quoting style is preserved by matching the existing line shape.
  out = out.replace(/^started: .*$/m, `started: '${newStarted}'`);

  // Every stage is stamped "no later than the bolt's real completion".
  out = out.replace(
    /^(\s+)completed: .*$/gm,
    (line, indent) => (indent.length >= 4 ? `${indent}completed: '${completed}'` : line),
  );

  if (!/^timestamps_reconstructed:/m.test(out)) {
    out = out.replace(
      /^completed: .*$/m,
      (line) => `${line}\n# started and per-stage times were invented; rebuilt as evidenced bounds\n# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".\ntimestamps_reconstructed: true`,
    );
  }

  if (!dryRun) await writeFile(path.join(BOLTS, dir, 'bolt.md'), out, 'utf8');
  console.log(`fix   ${dir}  started ${String(meta.started)} -> ${newStarted}  (completed ${completed})`);
  repaired += 1;
}

console.log(`\n${dryRun ? '[dry run] ' : ''}repaired ${repaired}, already consistent ${untouched}, of ${bolts.length}`);
