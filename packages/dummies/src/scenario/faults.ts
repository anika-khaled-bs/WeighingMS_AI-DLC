import type { FastifyInstance } from 'fastify';
import { getScale, resetScales } from '../scale/routes.js';
import { getScanner, resetScanner } from '../scanner/routes.js';
import { getPrinter, resetPrinter } from '../printer/routes.js';
import { reload, allBatches } from './store.js';
import { SCALES } from '../scale/model.js';

/**
 * Fault injection — the control surface that makes FR-30 … FR-34 testable.
 *
 * ⚠️  THIS IS A CONTROL SURFACE ON THE DUMMIES, NOT ON THE STATION.
 *
 * The station must have no awareness that faults can be injected. It observes only
 * the symptom — a stream that stops, a 503, an out-of-calibration flag — exactly as
 * it would with real hardware. If the station ever imported anything from here, the
 * failure tests would be proving the wrong thing.
 *
 * Without these switches the status strip's failure states (FR-34) cannot be
 * exercised at all, and `STEP-30-failure-tests.md` would be unwritable.
 */

export type FaultTarget =
  | 'orgatex'
  | 'scale'
  | 'scanner'
  | 'printer'
  | 'calibration';

interface FaultState {
  orgatex: boolean;
  scale: boolean;
  scanner: boolean;
  printer: boolean;
  calibration: boolean;
}

const faults: FaultState = {
  orgatex: false,
  scale: false,
  scanner: false,
  printer: false,
  calibration: false,
};

export function isFaulted(target: FaultTarget): boolean {
  return faults[target];
}

export function currentFaults(): Readonly<FaultState> {
  return { ...faults };
}

/**
 * Apply a fault to the live device models.
 *
 * `scale` and `calibration` are separate switches on purpose: a disconnected scale
 * (FR-30) and an out-of-calibration scale (FR-14) demand different operator actions,
 * and a single switch would make them indistinguishable in testing.
 */
export function setFault(target: FaultTarget, faulted: boolean): void {
  faults[target] = faulted;

  switch (target) {
    case 'scale':
      for (const spec of SCALES) getScale(spec.scaleId)?.setConnected(!faulted);
      break;
    case 'calibration':
      for (const spec of SCALES) getScale(spec.scaleId)?.setCalibration(!faulted);
      break;
    case 'scanner':
      getScanner().setConnected(!faulted);
      break;
    case 'printer':
      getPrinter().setConnected(!faulted);
      break;
    case 'orgatex':
      // Enforced in the request hook below rather than on a model, because
      // "unreachable MES" is a transport condition, not a device state.
      break;
  }
}

export function clearAllFaults(): void {
  for (const target of Object.keys(faults) as FaultTarget[]) {
    setFault(target, false);
  }
}

export function registerScenarioRoutes(app: FastifyInstance): void {
  /**
   * A faulted OrgaTEX must look unreachable, not merely unhelpful.
   *
   * 503 with no body is the closest honest simulation of an MES that is down: the
   * station's adapter should fall back to cache and queue for sync (FR-31) on the
   * strength of the transport failure alone.
   */
  app.addHook('onRequest', (request, reply, done) => {
    if (faults.orgatex && request.url.startsWith('/api/batches')) {
      reply.code(503).send({ error: 'ORGATEX_UNAVAILABLE' });
      return;
    }
    done();
  });

  app.get('/api/scenario/faults', () => ({ faults: currentFaults() }));

  app.post<{ Params: { target: string }; Body: { faulted?: boolean } }>(
    '/api/scenario/faults/:target',
    (request, reply) => {
      const target = request.params.target as FaultTarget;
      const valid: FaultTarget[] = [
        'orgatex',
        'scale',
        'scanner',
        'printer',
        'calibration',
      ];
      if (!valid.includes(target)) {
        return reply.code(400).send({
          error: 'UNKNOWN_FAULT_TARGET',
          message: `target must be one of ${valid.join(', ')}`,
        });
      }
      const faulted = request.body.faulted ?? true;
      setFault(target, faulted);
      return reply.send({ target, faulted, faults: currentFaults() });
    },
  );

  /** The whole scenario, as served. Exported for Workbook Step 17 evidence. */
  app.get('/api/scenario', () => ({
    batches: allBatches(),
    scales: SCALES,
    faults: currentFaults(),
  }));

  /** Reset everything to the initial condition. Repeatable demos depend on it. */
  app.post('/api/scenario/reload', () => {
    reload();
    resetScales();
    resetScanner();
    resetPrinter();
    clearAllFaults();
    return { reloaded: true };
  });
}
