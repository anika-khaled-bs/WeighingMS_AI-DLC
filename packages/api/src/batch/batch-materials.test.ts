import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { toDecimalString } from '@weighingms/shared';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createHttpOrgatexAdapter } from '../adapters/orgatex/http-adapter.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createBatchCache, type BatchCache } from '../orgatex/batch-cache.js';
import { createRecipeCache, type RecipeCache } from '../orgatex/recipe-cache.js';
import { createClassifier } from '../scanner/classify.js';
import { createBatchService, type BatchService } from './batch-service.js';
import {
  createMaterialsService,
  type MaterialsService,
} from '../materials/materials-service.js';

let db: Db;
let dummy: FastifyInstance;
let audit: AuditLog;
let batchCache: BatchCache;
let recipes: RecipeCache;
let batches: BatchService;
let materials: MaterialsService;

const YELLOW = 'DYE-4471-Y';
const SULPHATE = 'AUX-0101';

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  const port = createHttpOrgatexAdapter({
    baseUrl: `http://127.0.0.1:${String(address.port)}`,
    timeoutMs: 2000,
  });
  batchCache = createBatchCache(db, port);
  recipes = createRecipeCache(db, port);
  batches = createBatchService(db, batchCache, audit);
  materials = createMaterialsService(db, recipes, createClassifier(), audit);

  await batchCache.refresh();
  await recipes.refresh('B-24187');
  await recipes.refresh('B-24190');
});

afterEach(async () => {
  await dummy.close();
  closeDatabase(db);
});

// ---------------------------------------------------------------------------
// Bolt 022 — queue and eligibility
// ---------------------------------------------------------------------------

describe('queue and eligibility — FR-01, FR-02, D-06', () => {
  it('shows every batch, including ones that cannot be started', () => {
    // QUEUED batches are visible but refused. Hiding work makes the station look
    // idle when it is not, and operators then go looking for the list elsewhere.
    const view = batches.queue();
    expect(view.entries.map((e) => e.batchId)).toEqual([
      'B-24187',
      'B-24188',
      'B-24190',
      'B-24191',
    ]);
  });

  it('marks RELEASED batches selectable', () => {
    const entry = batches.queue().entries.find((e) => e.batchId === 'B-24187');
    expect(entry).toMatchObject({ selectable: true, refusalReason: undefined });
  });

  it('REFUSES a QUEUED batch — the prototype permits this and D-06 rejects it', () => {
    // Weighing against a recipe still being changed upstream is the error BR-03
    // exists to prevent. This divergence from the prototype needs a test, or a
    // later reader will "fix" it back.
    const entry = batches.queue().entries.find((e) => e.batchId === 'B-24188');
    expect(entry).toMatchObject({ selectable: false, refusalReason: 'NOT_RELEASED' });
  });

  it('carries the refusal reason so the UI renders rather than recomputes it', () => {
    const refused = batches.queue().entries.filter((e) => !e.selectable);
    expect(refused.length).toBeGreaterThan(0);
    for (const e of refused) expect(e.refusalReason).toBeDefined();
  });

  it('accepts a WEIGHING batch, which is what makes NFR-06 satisfiable', async () => {
    await dummy.inject({
      method: 'POST',
      url: '/api/batches/B-24190/status',
      payload: { status: 'WEIGHING' },
    });
    await batchCache.refresh();
    expect(
      batches.queue().entries.find((e) => e.batchId === 'B-24190')?.selectable,
    ).toBe(true);
  });

  it('refuses a COMPLETE batch distinctly from an unreleased one', async () => {
    await dummy.inject({
      method: 'POST',
      url: '/api/batches/B-24190/status',
      payload: { status: 'COMPLETE' },
    });
    await batchCache.refresh();
    // Different operator action: "already done" versus "not yet released".
    expect(
      batches.queue().entries.find((e) => e.batchId === 'B-24190')?.refusalReason,
    ).toBe('ALREADY_COMPLETE');
  });

  it('carries cache age, so the UI can be honest about staleness', () => {
    expect(batches.queue().ageMs).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------
// Bolt 023 — selection
// ---------------------------------------------------------------------------

describe('selection — FR-03', () => {
  it('selects a released batch by scan', () => {
    const result = batches.select('B-24187', 'OP-1', 'scan');
    expect(result).toMatchObject({ ok: true, context: { batchId: 'B-24187' } });
  });

  it('selects by touch with an IDENTICAL resulting state', () => {
    // One operation, two inputs. Divergent paths would let the two drift.
    const byScan = batches.select('B-24187', 'OP-1', 'scan');
    batches.clearActive('test');
    const byTouch = batches.select('B-24187', 'OP-1', 'touch');

    const strip = (r: typeof byScan): unknown =>
      r.ok ? { ...r.context, selectedAt: 'x' } : r;
    expect(strip(byTouch)).toEqual(strip(byScan));
  });

  it('records which input method was used', () => {
    // Cheap to record, and the first question asked after a wrong-batch incident.
    batches.select('B-24187', 'OP-1', 'touch');
    const event = audit.all().find((e) => e.eventType === 'BATCH_SELECTED');
    expect(event?.detail).toMatchObject({ input: 'touch' });
  });

  it('refuses an unknown batch, naming it', () => {
    expect(batches.select('NOT-A-BATCH', 'OP-1', 'scan')).toEqual({
      ok: false,
      reason: 'UNKNOWN_BATCH',
    });
  });

  it('refuses a QUEUED batch on BOTH input paths with the same reason', () => {
    expect(batches.select('B-24188', 'OP-1', 'scan')).toEqual({
      ok: false,
      reason: 'NOT_RELEASED',
    });
    expect(batches.select('B-24188', 'OP-1', 'touch')).toEqual({
      ok: false,
      reason: 'NOT_RELEASED',
    });
  });

  it('refuses to switch while another batch is active', () => {
    // Switching silently would abandon partially gathered state with no record.
    batches.select('B-24187', 'OP-1', 'scan');
    expect(batches.select('B-24190', 'OP-1', 'scan')).toEqual({
      ok: false,
      reason: 'ANOTHER_BATCH_ACTIVE',
    });
  });

  it('refuses a released batch with no cached recipe, distinctly', async () => {
    await dummy.inject({
      method: 'POST',
      url: '/api/batches/B-24191/status',
      payload: { status: 'RELEASED' },
    });
    await batchCache.refresh();
    // The operator should be told the recipe is missing, not that the batch is
    // unreleased — a different problem with a different owner.
    expect(batches.select('B-24191', 'OP-1', 'scan')).toEqual({
      ok: false,
      reason: 'NO_RECIPE',
    });
  });

  it('audits every refusal', () => {
    batches.select('B-24188', 'OP-1', 'scan');
    expect(audit.all().map((e) => e.eventType)).toContain('BATCH_SELECTION_REFUSED');
  });

  it('re-checks eligibility at selection time, not from the rendered view', async () => {
    const view = batches.queue();
    expect(view.entries.find((e) => e.batchId === 'B-24190')?.selectable).toBe(true);

    // Status changes upstream after the render.
    await dummy.inject({
      method: 'POST',
      url: '/api/batches/B-24190/status',
      payload: { status: 'QUEUED' },
    });
    await batchCache.refresh();

    // The stale render must not authorise the selection.
    expect(batches.select('B-24190', 'OP-1', 'touch')).toEqual({
      ok: false,
      reason: 'NOT_RELEASED',
    });
  });
});

// ---------------------------------------------------------------------------
// Bolt 024 — batch context
// ---------------------------------------------------------------------------

describe('batch context — FR-04, NFR-06', () => {
  it('exposes the context the shell displays', () => {
    batches.select('B-24187', 'OP-1', 'scan');
    expect(batches.activeContext()).toMatchObject({
      batchId: 'B-24187',
      orderId: 'SO-9931',
      machine: 'JET-04',
      shade: 'Teal 4C',
      operatorId: 'OP-1',
    });
  });

  it('survives a restart, so the operator does not lose their place', () => {
    const file = `/tmp/weighingms-batch-${String(Date.now())}.sqlite`;
    const first = openDatabase({ file });
    migrate(first);
    first
      .prepare(
        "INSERT INTO active_batch (id, batch_id, operator_id, selected_at, selection_input) VALUES (1, 'B-24187', 'OP-1', '2026-12-22T12:00:00Z', 'scan')",
      )
      .run();
    closeDatabase(first);

    const second = openDatabase({ file });
    const row = second
      .prepare<[], { batch_id: string }>('SELECT batch_id FROM active_batch')
      .get();
    expect(row?.batch_id).toBe('B-24187');
    closeDatabase(second);
  });

  it('has no context before a batch is selected', () => {
    expect(batches.activeContext()).toBeUndefined();
  });

  it('REPORTS a batch withdrawn upstream mid-weighing, rather than dropping it', () => {
    // ADR-3's recorded open risk, realised. A refresh REPLACES, so a withdrawn
    // batch would otherwise vanish from under the operator with no explanation —
    // while the work already done is real.
    batches.select('B-24187', 'OP-1', 'scan');

    db.prepare("DELETE FROM cached_batch WHERE batch_id = 'B-24187'").run();
    const outcome = batches.reconcileActive();

    expect(outcome.upstreamMissing).toBe(true);
    expect(batches.activeContext()).toMatchObject({
      batchId: 'B-24187',
      upstreamMissing: true,
    });
    expect(
      audit.all().some((e) => JSON.stringify(e.detail).includes('UPSTREAM_WITHDREW')),
    ).toBe(true);
  });

  it('clears the missing flag if the batch returns', async () => {
    batches.select('B-24187', 'OP-1', 'scan');
    db.prepare("DELETE FROM cached_batch WHERE batch_id = 'B-24187'").run();
    batches.reconcileActive();

    await batchCache.refresh();
    expect(batches.reconcileActive().upstreamMissing).toBe(false);
    expect(batches.activeContext()?.upstreamMissing).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Bolts 025-028 — materials
// ---------------------------------------------------------------------------

describe('component preconditions', () => {
  beforeEach(() => {
    batches.select('B-24187', 'OP-1', 'scan');
  });

  it('starts with every precondition missing', () => {
    expect(materials.state('B-24187', YELLOW).gaps).toEqual([
      'NOT_VERIFIED',
      'NO_LOT',
      'NO_CONTAINER',
      'NO_TARE',
    ]);
  });

  it('loads the five components in sequence', () => {
    expect(materials.componentsFor('B-24187').map((c) => c.componentId)).toEqual([
      'DYE-4471-B',
      'DYE-2204-R',
      'DYE-4471-Y',
      'AUX-0101',
      'AUX-0107',
    ]);
  });
});

describe('identity verification — FR-07', () => {
  beforeEach(() => {
    batches.select('B-24187', 'OP-1', 'scan');
  });

  it('accepts the correct dyestuff', () => {
    expect(materials.verifyIdentity('B-24187', YELLOW, 'DYE-4471', 'OP-1')).toEqual({
      ok: true,
    });
    expect(materials.state('B-24187', YELLOW).gaps).not.toContain('NOT_VERIFIED');
  });

  it('REJECTS the Blue when the Yellow is active — the id/code trap', () => {
    // DYE-4471-B carries code DYE-1180; DYE-4471-Y carries DYE-4471. Matching on
    // the component id prefix would accept this, and the operator could not see
    // the difference until the fabric came out the wrong colour.
    const result = materials.verifyIdentity('B-24187', YELLOW, 'DYE-1180', 'OP-1');
    expect(result).toMatchObject({
      ok: false,
      reason: 'WRONG_MATERIAL',
      expected: 'DYE-4471',
      scanned: 'DYE-1180',
    });
  });

  it('names BOTH materials, so the operator knows what to fetch', () => {
    const result = materials.verifyIdentity('B-24187', SULPHATE, 'DYE-1180', 'OP-1');
    expect(result).toMatchObject({ expected: 'AUX-0101', scanned: 'DYE-1180' });
  });

  it('rejects a container label scanned where a dyestuff was expected', () => {
    expect(materials.verifyIdentity('B-24187', YELLOW, 'C-12', 'OP-1')).toMatchObject({
      ok: false,
      reason: 'NOT_A_DYESTUFF',
    });
  });

  it('AUDITS a failed verification — quality will ask about wrong-dye attempts', () => {
    materials.verifyIdentity('B-24187', YELLOW, 'DYE-1180', 'OP-1');
    const event = audit.all().find((e) => e.eventType === 'IDENTITY_VERIFICATION_FAILED');
    expect(event?.detail).toMatchObject({
      expected: 'DYE-4471',
      scanned: 'DYE-1180',
    });
  });

  it('is idempotent for a repeated correct scan', () => {
    materials.verifyIdentity('B-24187', YELLOW, 'DYE-4471', 'OP-1');
    expect(materials.verifyIdentity('B-24187', YELLOW, 'DYE-4471', 'OP-1').ok).toBe(true);
  });
});

describe('lot capture — FR-08', () => {
  beforeEach(() => {
    batches.select('B-24187', 'OP-1', 'scan');
  });

  it('records the lot against the component', () => {
    materials.captureLot('B-24187', YELLOW, '2026-0387', 'scan', 'OP-1');
    expect(materials.state('B-24187', YELLOW).lotId).toBe('2026-0387');
  });

  it('AUDITS a manually typed lot, but not a scanned one', () => {
    // Manual entry is the weak point: a typed lot can be wrong in ways a scanned
    // one cannot, and a recall needs to know which were keyed by hand.
    materials.captureLot('B-24187', YELLOW, '2026-0387', 'scan', 'OP-1');
    expect(audit.all().map((e) => e.eventType)).not.toContain('LOT_CAPTURED_MANUALLY');

    materials.captureLot('B-24187', SULPHATE, '2026-0112', 'manual', 'OP-1');
    expect(audit.all().map((e) => e.eventType)).toContain('LOT_CAPTURED_MANUALLY');
  });

  it('rejects an empty lot', () => {
    expect(materials.captureLot('B-24187', YELLOW, '   ', 'manual', 'OP-1').ok).toBe(
      false,
    );
  });

  it('leaves NO_LOT in the gaps until captured', () => {
    expect(materials.state('B-24187', YELLOW).gaps).toContain('NO_LOT');
    materials.captureLot('B-24187', YELLOW, '2026-0387', 'scan', 'OP-1');
    expect(materials.state('B-24187', YELLOW).gaps).not.toContain('NO_LOT');
  });
});

describe('container identification — FR-09', () => {
  beforeEach(() => {
    batches.select('B-24187', 'OP-1', 'scan');
  });

  it('accepts the container the recipe names', () => {
    expect(
      materials.identifyContainer('B-24187', YELLOW, 'C-12', 'scan', 'OP-1'),
    ).toEqual({ ok: true });
  });

  it('rejects the wrong container', () => {
    expect(
      materials.identifyContainer('B-24187', YELLOW, 'D-03', 'scan', 'OP-1'),
    ).toEqual({ ok: false, reason: 'WRONG_CONTAINER' });
  });

  it('normalises case', () => {
    expect(
      materials.identifyContainer('B-24187', YELLOW, 'c-12', 'scan', 'OP-1').ok,
    ).toBe(true);
  });

  it('reports a container already in use rather than reassigning it', () => {
    // Silent reassignment would misattribute tare between components.
    materials.identifyContainer('B-24187', SULPHATE, 'D-03', 'scan', 'OP-1');
    db.prepare(
      "UPDATE cached_component SET container_id = 'D-03' WHERE batch_id = 'B-24187' AND component_id = 'AUX-0107'",
    ).run();
    expect(
      materials.identifyContainer('B-24187', 'AUX-0107', 'D-03', 'scan', 'OP-1'),
    ).toEqual({ ok: false, reason: 'CONTAINER_IN_USE' });
  });
});

describe('tare — FR-10', () => {
  beforeEach(() => {
    batches.select('B-24187', 'OP-1', 'scan');
    materials.identifyContainer('B-24187', SULPHATE, 'D-03', 'scan', 'OP-1');
  });

  it('refuses to tare before a container is identified', () => {
    expect(materials.applyTare('B-24187', YELLOW, '214', 'OP-1')).toEqual({
      ok: false,
      reason: 'NO_CONTAINER',
    });
  });

  it('records BOTH the master and the measured tare', () => {
    // One value alone cannot distinguish a wrong container from a drifting scale.
    const result = materials.applyTare('B-24187', SULPHATE, '1.850', 'OP-1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(toDecimalString(result.masterTare)).toBe('1.850');
    expect(toDecimalString(result.measuredTare)).toBe('1.850');
  });

  it('flags a discrepancy that suggests the wrong container', () => {
    // 1.850 kg master against a 2.400 kg measurement: 30% out. That is a drum,
    // not dust.
    const result = materials.applyTare('B-24187', SULPHATE, '2.400', 'OP-1');
    expect(result.ok && result.discrepancy).toBe(true);
  });

  it('does not flag a small difference as a discrepancy', () => {
    // 1.860 against 1.850 is 0.5% — residue, not the wrong drum.
    const result = materials.applyTare('B-24187', SULPHATE, '1.860', 'OP-1');
    expect(result.ok && result.discrepancy).toBe(false);
  });

  it('keeps tare arithmetic exact', () => {
    const result = materials.applyTare('B-24187', SULPHATE, '1.850', 'OP-1');
    expect(result.ok && toDecimalString(result.measuredTare)).toBe('1.850');
  });

  it('audits the tare with both values and the verdict', () => {
    materials.applyTare('B-24187', SULPHATE, '1.850', 'OP-1');
    const event = audit
      .all()
      .find((e) => e.eventType === 'TARE_APPLIED' && e.componentId === SULPHATE);
    expect(event?.detail).toMatchObject({
      masterTareQty: '1.850',
      measuredTareQty: '1.850',
      discrepancy: false,
    });
  });

  it('closes the last gap once applied', () => {
    materials.verifyIdentity('B-24187', SULPHATE, 'AUX-0101', 'OP-1');
    materials.captureLot('B-24187', SULPHATE, '2026-0112', 'scan', 'OP-1');
    materials.applyTare('B-24187', SULPHATE, '1.850', 'OP-1');
    expect(materials.state('B-24187', SULPHATE).gaps).toEqual([]);
  });
});
