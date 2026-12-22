import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createHttpOrgatexAdapter } from '../adapters/orgatex/http-adapter.js';
import { createSseScaleAdapter } from '../adapters/scale/sse-adapter.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createBatchCache } from '../orgatex/batch-cache.js';
import { createRecipeCache } from '../orgatex/recipe-cache.js';
import { createClassifier } from '../scanner/classify.js';
import { createBatchService, type BatchService } from '../batch/batch-service.js';
import { createMaterialsService, type MaterialsService } from '../materials/materials-service.js';
import { createScaleService, type ScaleService } from '../scale/scale-service.js';
import { createWeighingSession, type WeighingSession } from './weighing-session.js';
import {
  createTraceabilityService,
  type TraceabilityService,
} from '../traceability/traceability.js';

let db: Db;
let dummy: FastifyInstance;
let base: string;
let audit: AuditLog;
let batches: BatchService;
let materials: MaterialsService;
let scales: ScaleService;
let session: WeighingSession;
let trace: TraceabilityService;

const B = 'B-24187';
const SEED = [
  { id: 'DYE-4471-B', code: 'DYE-1180', lot: '2026-0341', container: 'C-09', tare: '214', scale: 'SCALE-3KG', target: '1240.0', tol: '6.0' },
  { id: 'DYE-2204-R', code: 'DYE-2204', lot: '2026-0298', container: 'C-11', tare: '214', scale: 'SCALE-3KG', target: '386.0', tol: '2.0' },
  { id: 'DYE-4471-Y', code: 'DYE-4471', lot: '2026-0387', container: 'C-12', tare: '214', scale: 'SCALE-3KG', target: '94.0', tol: '0.5' },
  { id: 'AUX-0101', code: 'AUX-0101', lot: '2026-0112', container: 'D-03', tare: '1.850', scale: 'SCALE-32KG', target: '24.000', tol: '0.120' },
  { id: 'AUX-0107', code: 'AUX-0107', lot: '2026-0155', container: 'D-05', tare: '1.850', scale: 'SCALE-32KG', target: '9.600', tol: '0.048' },
] as const;

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  base = `http://127.0.0.1:${String(address.port)}`;
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  const orgatex = createHttpOrgatexAdapter({ baseUrl: base, timeoutMs: 2000 });
  const cache = createBatchCache(db, orgatex);
  const recipes = createRecipeCache(db, orgatex);
  materials = createMaterialsService(db, recipes, createClassifier(), audit);
  scales = createScaleService(createSseScaleAdapter({ baseUrl: base, silenceTimeoutMs: 600 }), audit);
  batches = createBatchService(db, cache, audit);
  session = createWeighingSession(db, materials, scales, audit);
  trace = createTraceabilityService(db, session, audit, (id) =>
    materials.componentsFor(id).map((c) => ({ componentId: c.componentId, name: c.name })),
  );

  await cache.refresh();
  await recipes.refresh(B);
  await scales.loadRegistry();
  batches.select(B, 'OP-1', 'scan');
});

afterEach(async () => {
  scales.stopWatching();
  await dummy.close();
  closeDatabase(db);
});

/** Satisfy every material precondition for a component. */
function prepare(index: number): void {
  const c = SEED[index];
  if (c === undefined) throw new Error('bad index');
  materials.verifyIdentity(B, c.id, c.code, 'OP-1');
  materials.captureLot(B, c.id, c.lot, 'scan', 'OP-1');
  materials.identifyContainer(B, c.id, c.container, 'scan', 'OP-1');
  materials.applyTare(B, c.id, c.tare, 'OP-1');
}

/** Pour to a settled reading and wait for the station to see it. */
async function pourTo(index: number, mode: 'ok' | 'over' | 'under'): Promise<void> {
  const c = SEED[index];
  if (c === undefined) throw new Error('bad index');
  await dummy.inject({
    method: 'POST',
    url: `/api/scales/${c.scale}/load`,
    payload: { grossQty: c.tare },
  });
  await dummy.inject({ method: 'POST', url: `/api/scales/${c.scale}/tare`, payload: {} });
  await dummy.inject({
    method: 'POST',
    url: `/api/scales/${c.scale}/pour`,
    payload: { targetQty: c.target, toleranceQty: c.tol, mode },
  });

  await new Promise<void>((resolve) => {
    const deadline = Date.now() + 6000;
    scales.watch(c.scale, (live) => {
      if (live.reading.stable || Date.now() > deadline) resolve();
    });
  });
}

// ---------------------------------------------------------------------------
// Bolt 029 — target and still-to-weigh
// ---------------------------------------------------------------------------

describe('weigh view — FR-16, FR-17', () => {
  it('starts on the first component in MES sequence', () => {
    expect(session.activeComponent(B)?.componentId).toBe('DYE-4471-B');
  });

  it('shows target, tolerance and band bounds', () => {
    scales.watch('SCALE-3KG', () => undefined);
    const view = session.view(B);
    expect(view).toMatchObject({
      targetQty: '1240.0',
      toleranceQty: '6.0',
      bandMinQty: '1234.0',
      bandMaxQty: '1246.0',
    });
  });

  it('carries the axis maximum, distinct from scale capacity', () => {
    // Finding 10.5. On a 3 kg capacity axis, Yellow RGB's band would vanish.
    const view = session.view(B);
    expect(view?.axisMax).toBe('1600');
    expect(view?.scaleId).toBe('SCALE-3KG');
  });

  it('shows no live value before any reading arrives', () => {
    const view = session.view(B);
    expect(view?.liveQty).toBeUndefined();
    expect(view?.zone).toBeUndefined();
  });

  it('clamps still-to-weigh at zero once past target', async () => {
    await pourTo(0, 'over');
    const view = session.view(B);
    expect(view?.remainingQty).toBe('0.0');
  });
});

// ---------------------------------------------------------------------------
// Bolt 030 — confirmation gating and the immutable record
// ---------------------------------------------------------------------------

describe('confirmation gating — FR-20', () => {
  it('refuses with every unmet precondition named, not just the first', () => {
    // A single "cannot confirm" would leave the operator with no idea what to fix.
    const result = session.confirm(B, 'OP-1');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.blockers).toEqual(
      expect.arrayContaining(['NOT_VERIFIED', 'NO_LOT', 'NO_CONTAINER', 'NO_TARE']),
    );
  });

  it('refuses when the material preconditions are met but the scale is silent', () => {
    prepare(0);
    const result = session.confirm(B, 'OP-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.blockers).toContain('SCALE_DISCONNECTED');
  });

  it('confirms when every precondition is met and the reading is in tolerance', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    const result = session.confirm(B, 'OP-1');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.record.zone).toBe('ok');
  });

  it('REFUSES an out-of-tolerance reading', async () => {
    prepare(0);
    await pourTo(0, 'over');
    const result = session.confirm(B, 'OP-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.blockers).toContain('OUT_OF_TOLERANCE');
  });

  it('refuses a NEAR reading — a colour cue is not permission', async () => {
    // Treating `near` as acceptable would silently widen every band in the
    // product by 10% of target.
    prepare(0);
    await pourTo(0, 'under');
    const view = session.view(B);
    expect(view?.zone === 'near' || view?.zone === 'under').toBe(true);
    expect(session.confirm(B, 'OP-1').ok).toBe(false);
  });

  it('refuses a second confirmation of the same component', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    // The next call sees the next component, which has no preconditions met.
    const second = session.confirm(B, 'OP-1');
    expect(second.ok).toBe(false);
  });

  it('refuses when the scale is out of calibration', async () => {
    prepare(0);
    await dummy.inject({
      method: 'POST',
      url: '/api/scenario/faults/calibration',
      payload: { faulted: true },
    });
    await pourTo(0, 'ok');
    const result = session.confirm(B, 'OP-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.blockers).toContain('SCALE_UNCALIBRATED');
  });

  it('REFUSES A DIRECT CALL that bypasses the UI entirely', async () => {
    // Boundary B5. The UI's disabled button is a convenience, not the control.
    // This calls the domain directly with an out-of-tolerance reading, exactly as
    // someone with the network tab open would.
    prepare(0);
    await pourTo(0, 'over');
    expect(session.confirm(B, 'OP-1').ok).toBe(false);
  });

  it('re-evaluates at processing time, not from the rendered view', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    expect(session.view(B)?.blockers).toEqual([]);

    // The reading leaves tolerance after the view was rendered.
    await dummy.inject({
      method: 'POST',
      url: '/api/scales/SCALE-3KG/pour',
      payload: { targetQty: '1240.0', toleranceQty: '6.0', mode: 'over' },
    });
    await pourTo(0, 'over');

    expect(session.confirm(B, 'OP-1').ok).toBe(false);
  });
});

describe('the confirmed record — DR-01, DR-02', () => {
  beforeEach(async () => {
    prepare(0);
    await pourTo(0, 'ok');
  });

  it('records the full traceability set for the component', () => {
    const result = session.confirm(B, 'OP-1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record).toMatchObject({
      componentId: 'DYE-4471-B',
      dyestuffCode: 'DYE-1180',
      lotId: '2026-0341',
      containerId: 'C-09',
      targetQty: '1240.0',
      unit: 'g',
      zone: 'ok',
      scaleId: 'SCALE-3KG',
      inCalibration: true,
      operatorId: 'OP-1',
    });
  });

  it('is IMMUTABLE — UPDATE is refused by the database', () => {
    session.confirm(B, 'OP-1');
    expect(() =>
      db.prepare("UPDATE weighing_record SET actual_qty = '9999.9'").run(),
    ).toThrow(/immutable/);
  });

  it('is IMMUTABLE — DELETE is refused by the database', () => {
    session.confirm(B, 'OP-1');
    expect(() => db.prepare('DELETE FROM weighing_record').run()).toThrow(/immutable/);
  });

  it('leaves the value unchanged after a refused update', () => {
    const result = session.confirm(B, 'OP-1');
    if (!result.ok) throw new Error('confirm failed');
    try {
      db.prepare("UPDATE weighing_record SET zone = 'ok', actual_qty = '1.0'").run();
    } catch {
      /* expected */
    }
    expect(session.recordsFor(B)[0]?.actualQty).toBe(result.record.actualQty);
  });

  it('survives a crash — written durably before acknowledgement', () => {
    const file = `/tmp/weighingms-record-${String(Date.now())}.sqlite`;
    const first = openDatabase({ file });
    migrate(first);
    first
      .prepare(
        `INSERT INTO weighing_record (record_id, batch_id, component_id, dyestuff_code,
          component_name, lot_id, container_id, target_qty, tolerance_qty, actual_qty,
          tare_qty, unit, zone, scale_id, in_calibration, operator_id, recorded_at)
         VALUES ('r1','B-24187','DYE-4471-Y','DYE-4471','Yellow','2026-0387','C-12',
          '94.0','0.5','94.2','214','g','ok','SCALE-3KG',1,'OP-1','2026-12-22T12:00:00Z')`,
      )
      .run();
    closeDatabase(first);

    const second = openDatabase({ file });
    const row = second
      .prepare<[], { actual_qty: string }>('SELECT actual_qty FROM weighing_record')
      .get();
    expect(row?.actual_qty).toBe('94.2');
    closeDatabase(second);
  });

  it('audits the confirmation', () => {
    session.confirm(B, 'OP-1');
    const event = audit.all().find((e) => e.eventType === 'COMPONENT_CONFIRMED');
    expect(event?.detail).toMatchObject({ zone: 'ok', overridden: false });
  });
});

// ---------------------------------------------------------------------------
// Bolt 031 — progression and quit
// ---------------------------------------------------------------------------

describe('progression — FR-24', () => {
  it('advances to the next component automatically', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    expect(session.activeComponent(B)?.componentId).toBe('DYE-2204-R');
  });

  it('marks confirmed components done and the rest pending', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    const progress = session.progress(B);
    expect(progress.get('DYE-4471-B')).toBe('done');
    expect(progress.get('DYE-2204-R')).toBe('active');
    expect(progress.get('AUX-0107')).toBe('pending');
  });

  it('RESETS per-component state on advance', async () => {
    // A carried-over verification would let the next component be weighed
    // without its own identity check, defeating FR-07.
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    expect(materials.state(B, 'DYE-2204-R').gaps).toEqual([
      'NOT_VERIFIED',
      'NO_LOT',
      'NO_CONTAINER',
      'NO_TARE',
    ]);
  });

  it('runs the whole five-component batch, switching scales mid-way', async () => {
    // Workbook Step 23. The scale switch at component 4 is the visible proof
    // that routing is real.
    const scalesSeen: string[] = [];
    for (let i = 0; i < SEED.length; i++) {
      prepare(i);
      await pourTo(i, 'ok');
      scalesSeen.push(SEED[i]!.scale);
      const result = session.confirm(B, 'OP-1');
      expect(result.ok).toBe(true);
    }
    expect(scalesSeen).toEqual([
      'SCALE-3KG', 'SCALE-3KG', 'SCALE-3KG', 'SCALE-32KG', 'SCALE-32KG',
    ]);
    expect(session.isComplete(B)).toBe(true);
    expect(session.activeComponent(B)).toBeUndefined();
  });
});

describe('quit — FR-21', () => {
  it('writes NO record', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.quit(B, 'OP-1');
    expect(session.recordsFor(B)).toHaveLength(0);
  });

  it('leaves the component active and resets its state', () => {
    prepare(0);
    session.quit(B, 'OP-1');
    expect(session.activeComponent(B)?.componentId).toBe('DYE-4471-B');
    expect(materials.state(B, 'DYE-4471-B').gaps).toContain('NOT_VERIFIED');
  });

  it('is audited', () => {
    session.quit(B, 'OP-1');
    expect(audit.all().map((e) => e.eventType)).toContain('COMPONENT_QUIT');
  });

  it('does NOT affect previously confirmed components', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    session.quit(B, 'OP-1');
    expect(session.recordsFor(B)).toHaveLength(1);
  });

  it('differs from re-tare: re-tare keeps the component active and verified', async () => {
    // The prototype binds Quit and Re-tare to the same reset() and so cannot
    // distinguish them. Quit abandons everything; re-tare only re-zeroes.
    prepare(0);
    await scales.tare('SCALE-3KG', 'OP-1', true);
    expect(materials.state(B, 'DYE-4471-B').gaps).not.toContain('NOT_VERIFIED');

    session.quit(B, 'OP-1');
    expect(materials.state(B, 'DYE-4471-B').gaps).toContain('NOT_VERIFIED');
  });
});

// ---------------------------------------------------------------------------
// Bolts 032 / 033 — over-dose and override
// ---------------------------------------------------------------------------

describe('over-dose — FR-22 (state and refusal; the figure awaits Step 24)', () => {
  beforeEach(async () => {
    prepare(2);
    // Advance to Yellow RGB, the Step 24 case.
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    prepare(1);
    await pourTo(1, 'ok');
    session.confirm(B, 'OP-1');
    prepare(2);
  });

  it('detects the over-dose state independently of the surplus convention', async () => {
    await pourTo(2, 'over');
    const view = session.view(B);
    expect(view?.overDose).toBe(true);
    expect(view?.zone).toBe('over');
  });

  it('refuses confirmation while over', async () => {
    await pourTo(2, 'over');
    expect(session.confirm(B, 'OP-1').ok).toBe(false);
  });

  it('reports a surplus figure using the current (placeholder) convention', async () => {
    // 96.4 g against 94.0 ± 0.5. The brief's reading gives 1.9; the prototype's
    // gives 2.4. The default is the brief's, PENDING the Step 24 decision.
    await pourTo(2, 'over');
    expect(session.view(B)?.surplusQty).toBe('1.9');
  });

  it('allows confirmation again once the reading returns within tolerance', async () => {
    await pourTo(2, 'over');
    expect(session.confirm(B, 'OP-1').ok).toBe(false);
    await pourTo(2, 'ok');
    expect(session.confirm(B, 'OP-1').ok).toBe(true);
  });
});

describe('supervisor override — FR-23', () => {
  beforeEach(async () => {
    prepare(0);
    await pourTo(0, 'over');
  });

  it('confirms an out-of-tolerance reading with an override', () => {
    const result = session.confirm(B, 'OP-1', {
      supervisorId: 'SUP-2',
      reason: 'Customer accepted shade deviation',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.overridden).toBe(true);
      expect(result.record.overrideBy).toBe('SUP-2');
      // The recorded zone is the TRUTH, not 'ok'. Recording it as ok would
      // launder a non-compliant weighing into a compliant-looking record.
      expect(result.record.zone).toBe('over');
    }
  });

  it('records both identities and the reason in the audit', () => {
    session.confirm(B, 'OP-1', { supervisorId: 'SUP-2', reason: 'agreed with customer' });
    const event = audit.all().find((e) => e.eventType === 'TOLERANCE_OVERRIDDEN');
    expect(event?.actorId).toBe('SUP-2');
    expect(event?.detail).toMatchObject({
      authorisedOperator: 'OP-1',
      reason: 'agreed with customer',
    });
  });

  it('does NOT carry the override to the next component', async () => {
    session.confirm(B, 'OP-1', { supervisorId: 'SUP-2', reason: 'x' });
    prepare(1);
    await pourTo(1, 'over');
    // The next component needs its own authorisation.
    expect(session.confirm(B, 'OP-1').ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Bolts 034 / 035 — completion and traceability
// ---------------------------------------------------------------------------

describe('batch completion — FR-25', () => {
  async function weighAll(): Promise<void> {
    for (let i = 0; i < SEED.length; i++) {
      prepare(i);
      await pourTo(i, 'ok');
      session.confirm(B, 'OP-1');
    }
  }

  it('refuses completion while components remain, naming them', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    const result = trace.complete(B, 'OP-1');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.outstanding).toContain('Soda Ash');
      expect(result.outstanding).toHaveLength(4);
    }
  });

  it('completes once every component is confirmed', async () => {
    await weighAll();
    const result = trace.complete(B, 'OP-1');
    expect(result.ok).toBe(true);
  });

  it('COMPUTES the total from what was ACTUALLY weighed', async () => {
    // The prototype shows 35.322 kg, and that figure is arithmetically correct —
    // for the prototype's own invented actuals (1241.5, 385.4, 94.2, 23.980,
    // 9.621). It is NOT what this station weighs.
    //
    // The dummy lands each pour at target + tolerance x 0.4, giving 1242.4 g,
    // 386.8 g, 94.2 g, 24.048 kg and 9.619 kg — a total of 35.3904 kg.
    //
    // This is the Rule 5 point made concrete: the prototype's total belongs to
    // the prototype's data. A hard-coded 35.322 would have looked right in a
    // screenshot and been wrong about the batch.
    await weighAll();
    const result = trace.complete(B, 'OP-1');
    if (!result.ok) throw new Error('complete failed');

    expect(result.summary.records.map((r) => r.actualQty)).toEqual([
      '1242.4', '386.8', '94.2', '24.048', '9.619',
    ]);
    expect(result.summary.totalDispensedKg).toBe('35.3904');
  });

  it('DERIVES the all-within-tolerance verdict', async () => {
    await weighAll();
    const result = trace.complete(B, 'OP-1');
    expect(result.ok && result.summary.allWithinTolerance).toBe(true);
  });

  it('reports NOT all-within-tolerance when a component was overridden', async () => {
    prepare(0);
    await pourTo(0, 'over');
    session.confirm(B, 'OP-1', { supervisorId: 'SUP-2', reason: 'x' });
    for (let i = 1; i < SEED.length; i++) {
      prepare(i);
      await pourTo(i, 'ok');
      session.confirm(B, 'OP-1');
    }
    const result = trace.complete(B, 'OP-1');
    if (!result.ok) throw new Error('complete failed');
    // An overridden component is out of tolerance. Printing ALL WITHIN TOLERANCE
    // over it would be a falsehood on a document that travels with the goods.
    expect(result.summary.allWithinTolerance).toBe(false);
    expect(result.summary.overriddenCount).toBe(1);
  });

  it('audits completion', async () => {
    await weighAll();
    trace.complete(B, 'OP-1');
    expect(audit.all().map((e) => e.eventType)).toContain('BATCH_COMPLETED');
  });
});

describe('traceability set — FR-29', () => {
  it('ANSWERS THE RECALL QUESTION: which batches did a lot enter?', async () => {
    prepare(2);
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    prepare(1);
    await pourTo(1, 'ok');
    session.confirm(B, 'OP-1');
    prepare(2);
    await pourTo(2, 'ok');
    session.confirm(B, 'OP-1');

    expect(trace.batchesForLot('2026-0387')).toEqual(['B-24187']);
    expect(trace.batchesForLot('2026-9999')).toEqual([]);
  });

  it('includes the audit events, not only the records', () => {
    prepare(0);
    session.quit(B, 'OP-1');
    const set = trace.assemble(B);
    // Quits and failed verifications are the near-misses, and an audit of a
    // problem batch asks about them first.
    expect(set.events.map((e) => e.eventType)).toContain('COMPONENT_QUIT');
  });

  it('returns a PARTIAL set marked incomplete, rather than refusing', async () => {
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');
    const set = trace.assemble(B);
    expect(set.complete).toBe(false);
    expect(set.records).toHaveLength(1);
  });

  it('exports quantities as STRINGS, never JSON numbers', async () => {
    prepare(3);
    prepare(0);
    await pourTo(0, 'ok');
    session.confirm(B, 'OP-1');

    const json = trace.exportSet(B, 'SUP-2');
    expect(json).toContain('"actualQty": "');
    expect(json).not.toMatch(/"actualQty":\s*\d/);
  });

  it('audits the export — taking a copy is itself a disclosure', () => {
    trace.exportSet(B, 'SUP-2');
    expect(audit.all().map((e) => e.eventType)).toContain('TRACEABILITY_EXPORTED');
  });

  it('carries no credential material in the export', () => {
    const json = trace.exportSet(B, 'SUP-2');
    expect(json.toLowerCase()).not.toContain('pin');
    expect(json.toLowerCase()).not.toContain('hash');
  });
});
