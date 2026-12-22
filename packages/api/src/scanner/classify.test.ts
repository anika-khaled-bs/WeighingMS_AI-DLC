import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { createHttpScannerAdapter } from '../adapters/scanner/http-adapter.js';
import type { ScannerPort } from '../adapters/scanner/port.js';
import {
  createClassifier,
  matchesComponent,
  type Classifier,
} from './classify.js';

let dummy: FastifyInstance;
let scanner: ScannerPort;
let classifier: Classifier;

beforeEach(async () => {
  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  scanner = createHttpScannerAdapter({
    baseUrl: `http://127.0.0.1:${String(address.port)}`,
  });
  classifier = createClassifier();
});

afterEach(async () => {
  await dummy.close();
});

describe('scan intake — FR-03', () => {
  it('delivers a scanned payload intact', async () => {
    const result = await scanner.scan('B-24187');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.payload).toBe('B-24187');
  });

  it('reports the scanner as connected', async () => {
    const result = await scanner.status();
    expect(result).toMatchObject({ ok: true, value: { connected: true } });
  });

  it('distinguishes a dead scanner from a bad payload', async () => {
    // 503 means the device is gone (FR-33); 4xx means the payload was bad. The
    // station responds differently to each.
    const bad = await scanner.scan('');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.failure.kind).toBe('REJECTED');

    await dummy.inject({
      method: 'POST',
      url: '/api/scenario/faults/scanner',
      payload: { faulted: true },
    });
    const dead = await scanner.scan('B-24187');
    expect(dead.ok).toBe(false);
    if (!dead.ok) expect(dead.failure.kind).toBe('UNAVAILABLE');
  });
});

describe('classification — FR-07, FR-09, FR-28', () => {
  it.each([
    ['BADGE-OP-1', 'badge'],
    ['B-24187', 'batch'],
    ['DYE-1180', 'dyestuff'],
    ['DYE-4471', 'dyestuff'],
    ['AUX-0101', 'dyestuff'],
    ['C-09', 'container'],
    ['D-03', 'container'],
  ] as const)('classifies %s as %s', (payload, kind) => {
    const result = classifier.classify(payload);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.id.kind).toBe(kind);
  });

  it('covers every payload kind the seed scenario needs', () => {
    const seed = [
      'BADGE-OP-1', 'B-24187',
      'DYE-1180', 'DYE-2204', 'DYE-4471', 'AUX-0101', 'AUX-0107',
      'C-09', 'C-11', 'C-12', 'D-03', 'D-05',
    ];
    for (const payload of seed) {
      expect(classifier.classify(payload).ok).toBe(true);
    }
  });

  it('rejects an unrecognised payload rather than guessing', () => {
    const result = classifier.classify('TOTAL-NONSENSE-XYZ');
    expect(result).toMatchObject({ ok: false, reason: 'UNRECOGNISED' });
  });

  it.each(['', '   ', 'X'.repeat(300)])('rejects %o', (payload) => {
    expect(classifier.classify(payload).ok).toBe(false);
  });

  it('normalises case and surrounding whitespace', () => {
    // A scanner's prefix/suffix framing and a label printed in lower case are both
    // real, and neither should be a rejection.
    const result = classifier.classify('  b-24187 \n');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.id).toEqual({ kind: 'batch', value: 'B-24187' });
  });

  it('names the ACTUAL kind when the wrong label is scanned', () => {
    // "Not recognised" is useless at a scale. "That is a container label, scan the
    // dyestuff" tells the operator what to do next.
    const result = classifier.expect('C-09', 'dyestuff');
    expect(result).toMatchObject({
      ok: false,
      reason: 'WRONG_KIND',
      expected: 'dyestuff',
      actual: 'container',
    });
  });

  it('reports the expected kind even when the payload is gibberish', () => {
    expect(classifier.expect('???', 'batch')).toMatchObject({
      ok: false,
      reason: 'UNRECOGNISED',
      expected: 'batch',
    });
  });

  it('accepts a payload of the expected kind', () => {
    expect(classifier.expect('B-24187', 'batch').ok).toBe(true);
  });

  it('resolves an ambiguous payload deterministically by format order', () => {
    const ambiguous = createClassifier([
      { kind: 'batch', pattern: '^X-\\d+$' },
      { kind: 'container', pattern: '^X-\\d+$' },
    ]);
    const first = ambiguous.classify('X-1');
    const second = ambiguous.classify('X-1');
    expect(first).toEqual(second);
    if (first.ok) expect(first.id.kind).toBe('batch');
  });

  it('is configuration, so a site with different label formats needs no release', () => {
    const fciFormats = createClassifier([
      { kind: 'batch', pattern: '^WO[0-9]{8}$' },
      { kind: 'dyestuff', pattern: '^MAT/[A-Z]{3}/[0-9]+$' },
    ]);
    expect(fciFormats.classify('WO20260341').ok).toBe(true);
    expect(fciFormats.classify('MAT/RED/1180')).toMatchObject({
      ok: true,
      id: { kind: 'dyestuff' },
    });
    // And the default formats no longer apply.
    expect(fciFormats.classify('B-24187').ok).toBe(false);
  });
});

describe('matchesComponent — the id/code trap', () => {
  const blue = { code: 'DYE-1180' };
  const yellow = { code: 'DYE-4471' };

  it('matches a dyestuff on its CODE', () => {
    const scan = classifier.classify('DYE-4471');
    expect(scan.ok && matchesComponent(scan.id, yellow)).toBe(true);
  });

  it('REJECTS the Blue when the Yellow is active', () => {
    // The highest-value assertion in this unit.
    //
    // Component DYE-4471-B carries code DYE-1180; DYE-4471-Y carries code
    // DYE-4471. A classifier keyed on the component id PREFIX would see DYE-4471
    // on both and accept the wrong material — a wrong-dye error the operator
    // cannot see, and exactly what FR-07 exists to prevent.
    const scan = classifier.classify('DYE-1180');
    expect(scan.ok && matchesComponent(scan.id, yellow)).toBe(false);
    expect(scan.ok && matchesComponent(scan.id, blue)).toBe(true);
  });

  it('does not match a non-dyestuff scan against a component', () => {
    const container = classifier.classify('C-09');
    expect(container.ok && matchesComponent(container.id, blue)).toBe(false);
  });

  it('matches regardless of label case', () => {
    const scan = classifier.classify('dye-1180');
    expect(scan.ok && matchesComponent(scan.id, blue)).toBe(true);
  });
});

describe('typed identifiers', () => {
  it('will not let a container id satisfy a batch parameter', () => {
    const takesBatch = (id: { kind: 'batch'; value: string }): string => id.value;
    const container = classifier.classify('C-09');
    if (container.ok) {
      // @ts-expect-error — a container id is not a batch id
      expect(() => takesBatch(container.id)).toBeDefined();
    }
  });
});
