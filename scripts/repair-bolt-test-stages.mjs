/**
 * Add the missing `test` stage to each bolt's `stages_completed`.
 *
 * 44 of 45 bolts are marked `status: complete` and carry a test artifact on
 * disk, yet omit the `test` stage from their frontmatter. The work happened; the
 * bookkeeping missed it, because the stage list was hand-maintained while
 * `bolt-complete.cjs` wrote only the top-level `completed` field.
 *
 * ## What this repairs, and what it deliberately does not
 *
 * **Repaired**: the missing `test` entry. This is recoverable truth — the
 * artifact is on disk and named here, so the entry records something verifiable
 * rather than something assumed. Its timestamp is the bolt's own `completed`
 * value, which came from the tool and is real.
 *
 * **NOT repaired**: `started` and the per-stage timestamps, which are backwards
 * in 43 bolts because they were hand-written and invented. Those true times are
 * lost. Rewriting them to look consistent would repeat the exact mistake that
 * produced the problem, so the construction logs flag the gap instead.
 *
 * Edits are surgical text insertions, not a YAML re-dump: re-serialising would
 * reformat all 45 files and bury this one-line change in noise.
 *
 * Usage: node scripts/repair-bolt-test-stages.mjs [--dry-run]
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

let repaired = 0;
let skipped = 0;

for (const dir of dirs) {
  const file = path.join(BOLTS, dir, 'bolt.md');
  const raw = await readFile(file, 'utf8');

  const match = /^---\n([\s\S]*?)\n---/.exec(raw);
  if (match === null) throw new Error(`no frontmatter: ${dir}`);
  const meta = parseYaml(match[1]);

  if (meta.status !== 'complete') {
    console.log(`skip  ${dir} — status ${meta.status}`);
    skipped += 1;
    continue;
  }
  if ((meta.stages_completed ?? []).some((s) => s.name === 'test')) {
    skipped += 1;
    continue;
  }

  // The artifact must exist, or there is nothing to record.
  const entries = await readdir(path.join(BOLTS, dir));
  const artifact = entries.find((e) => /^(ddd-03-test-report|test-walkthrough)\.md$/.test(e));
  if (artifact === undefined) {
    throw new Error(`${dir}: no test artifact on disk — refusing to record a stage that cannot be evidenced`);
  }
  if (typeof meta.completed !== 'string') {
    throw new Error(`${dir}: complete but no \`completed\` timestamp to attribute the stage to`);
  }

  // Insert after the final stages_completed entry, which ends where the next
  // top-level key begins.
  const lines = raw.split('\n');
  const start = lines.findIndex((l) => l === 'stages_completed:');
  if (start === -1) throw new Error(`${dir}: no stages_completed block`);
  let end = start + 1;
  while (end < lines.length && /^\s+/.test(lines[end] ?? '')) end += 1;

  lines.splice(
    end,
    0,
    '  - name: test',
    `    completed: '${meta.completed}'`,
    `    artifact: ${artifact}`,
  );

  if (!dryRun) await writeFile(file, lines.join('\n'), 'utf8');
  console.log(`fix   ${dir} — test stage -> ${artifact}`);
  repaired += 1;
}

console.log(`\n${dryRun ? '[dry run] ' : ''}repaired ${repaired}, already correct ${skipped}, of ${dirs.length}`);
