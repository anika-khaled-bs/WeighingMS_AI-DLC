import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Workbook **Rule 5**, enforced mechanically.
 *
 * > "Dummy integrations are real development artifacts — do not hard-code fake
 * > data into the UI, use APIs."
 *
 * Every batch, component, target, tolerance, lot, container and colour the
 * operator sees must arrive over HTTP. A screenshot cannot prove this — a
 * hard-coded `35.322` looks identical to a computed one — so the guard is a scan
 * of the source.
 *
 * `STEP-19-network.png` is the human-readable evidence; this is the one that
 * fails the build.
 */

const SRC = join(import.meta.dirname);

/**
 * Values from the seed scenario.
 *
 * If any appears in the UI package, something was hard-coded instead of fetched.
 * Drawn from `docs/evidence/STEP-17-dummy-data.json`.
 */
const SCENARIO_VALUES = [
  // Batches
  'B-24187', 'B-24188', 'B-24190', 'B-24191',
  'SO-9931', 'SO-9944', 'SO-9951',
  'JET-04', 'JET-07', 'JET-02',
  'Teal 4C', 'Navy 2B', 'Crimson 7A',
  // Components and codes
  'Remazol', 'Sodium Sulphate', 'Soda Ash',
  'DYE-1180', 'DYE-2204', 'DYE-4471', 'AUX-0101', 'AUX-0107',
  // Quantities and the prototype's total
  '1240.0', '386.0', '94.0', '24.000', '9.600', '35.322',
  // Lots and containers
  '2026-0341', '2026-0298', '2026-0387', '2026-0112', '2026-0155',
  'C-09', 'C-11', 'C-12', 'D-03', 'D-05',
  // Colours from master data
  '#1f4fa8', '#b8253a', '#d9a520', '#c9d2dc', '#e4eaf0',
] as const;

/**
 * Strip comments before scanning.
 *
 * Found necessary on the first run: three checks failed on the explanatory
 * comments in this very codebase — including one on `D-05`, which is a container
 * id in the seed data *and* a decision reference.
 *
 * A comment that says "do not hard-code 35.322" is the opposite of a violation.
 * Scanning prose for data values produces false positives that teach people to
 * weaken the guard, which is worse than a slightly narrower guard.
 */
function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/, ''))
    .join('\n');
}

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry) && !entry.endsWith('.test.ts')) {
      found.push(full);
    }
  }
  return found;
}

describe('Rule 5 — no scenario data in the UI', () => {
  const files = sourceFiles(SRC);

  it('scans a non-trivial number of files', () => {
    // Guards against the guard silently passing because it found nothing.
    expect(files.length).toBeGreaterThan(8);
  });

  it.each(SCENARIO_VALUES)('does not hard-code %s anywhere', (value) => {
    const offenders = files.filter((file) =>
      codeOnly(readFileSync(file, 'utf8')).includes(value),
    );
    expect(offenders.map((f) => f.slice(SRC.length + 1))).toEqual([]);
  });

  it('contains no array literal that looks like a seeded batch list', () => {
    // The specific shape Rule 5 names: `const batches = [...]` inside a component.
    for (const file of files) {
      const source = codeOnly(readFileSync(file, 'utf8'));
      expect(source).not.toMatch(/const\s+(batches|components|recipe|seed)\s*=\s*\[/);
    }
  });

  it('reaches the server for its data', () => {
    // The positive half: the UI must actually call the API, not merely avoid
    // literals. A UI with no fetch and no literals would pass every check above.
    const api = readFileSync(join(SRC, 'api.ts'), 'utf8');
    expect(api).toContain('/api/queue');
    expect(api).toContain('/api/active');
    expect(api).toContain('EventSource');
  });
});

describe('boundary B5 — no business rule in the browser', () => {
  const files = sourceFiles(SRC);

  it('never recomputes a tolerance zone', () => {
    // The zone arrives decided on every frame. Recomputing it here would
    // duplicate the core safety rule in the least trustworthy place.
    for (const file of files) {
      const source = codeOnly(readFileSync(file, 'utf8'));
      // A comparison of a reading against a band bound would look like this.
      expect(source).not.toMatch(/liveQty\s*[<>]=?\s*/);
      expect(source).not.toMatch(/parseFloat\([^)]*\)\s*[<>]=?\s*parseFloat/);
    }
  });

  it('does no quantity arithmetic', () => {
    // Percentages for the progress bar are geometry, not quantities, and are
    // confined to ToleranceBar. Nothing else may compute with a weight.
    for (const file of files) {
      if (file.endsWith('ToleranceBar.tsx')) continue;
      const source = codeOnly(readFileSync(file, 'utf8'));
      expect(source).not.toMatch(/parseFloat/);
      expect(source).not.toMatch(/Number\.parseFloat/);
    }
  });
});
