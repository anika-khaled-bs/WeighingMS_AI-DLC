import type { FastifyInstance } from 'fastify';
import {
  allConsumption,
  consumptionFor,
  findBatch,
  allBatches,
  recordConsumption,
  setBatchStatus,
} from '../scenario/store.js';

/**
 * Dummy OrgaTEX — the MES substitute.
 *
 * ⚠️  A TRAINING CONTRACT, NOT A CLAIM ABOUT THE REAL ORGATEX INTERFACE.
 * The brief's unresolved integration questions remain unresolved. This shape exists
 * so the station can be built against a replaceable adapter (IR-07); the real
 * interface will differ and only the adapter should have to change.
 *
 * Endpoints per Workbook Step 16:
 *   GET  /api/batches
 *   GET  /api/batches/:batchId
 *   GET  /api/batches/:batchId/recipe
 *   POST /api/batches/:batchId/consumption
 *
 * Every quantity is serialised as a STRING (NFR-16).
 */

interface ConsumptionBody {
  readonly componentId?: string;
  readonly actualQty?: string;
  readonly unit?: string;
  readonly lotId?: string;
  readonly operatorId?: string;
  readonly overridden?: boolean;
  readonly recordedAt?: string;
  readonly idempotencyKey?: string;
}

export function registerOrgatexRoutes(app: FastifyInstance): void {
  /** The batch queue (FR-01). Recipe lines are omitted; this is a list view. */
  app.get('/api/batches', () => ({
    batches: allBatches().map(({ components: _components, ...summary }) => ({
      ...summary,
      componentCount: _components.length,
    })),
  }));

  app.get<{ Params: { batchId: string } }>(
    '/api/batches/:batchId',
    (request, reply) => {
      const batch = findBatch(request.params.batchId);
      if (batch === undefined) {
        return reply.code(404).send({
          error: 'BATCH_NOT_FOUND',
          message: `No batch ${request.params.batchId}`,
        });
      }
      const { components: _components, ...summary } = batch;
      return reply.send({ ...summary, componentCount: _components.length });
    },
  );

  /** The recipe (FR-05): targets, tolerances, units, sequence, lots, containers. */
  app.get<{ Params: { batchId: string } }>(
    '/api/batches/:batchId/recipe',
    (request, reply) => {
      const batch = findBatch(request.params.batchId);
      if (batch === undefined) {
        return reply.code(404).send({
          error: 'BATCH_NOT_FOUND',
          message: `No batch ${request.params.batchId}`,
        });
      }
      return reply.send({
        batchId: batch.batchId,
        components: [...batch.components].sort((a, b) => a.sequence - b.sequence),
      });
    },
  );

  /**
   * Post actual consumption (FR-26) — the ONLY write the station makes to OrgaTEX.
   *
   * Idempotent on `idempotencyKey`. The duplicate case is not an edge case: a crash
   * between post and acknowledgement is the normal route to a retry, and duplicate
   * consumption corrupts MES stock.
   */
  app.post<{ Params: { batchId: string }; Body: ConsumptionBody }>(
    '/api/batches/:batchId/consumption',
    (request, reply) => {
      const { batchId } = request.params;
      const batch = findBatch(batchId);

      // Referential integrity is enforced deliberately. A dummy that accepted
      // postings for non-existent batches would hide a real class of station bug.
      if (batch === undefined) {
        return reply
          .code(404)
          .send({ error: 'BATCH_NOT_FOUND', message: `No batch ${batchId}` });
      }

      const body = request.body;
      const missing = (
        ['componentId', 'actualQty', 'unit', 'lotId', 'operatorId', 'idempotencyKey'] as const
      ).filter((field) => {
        const value = body[field];
        return typeof value !== 'string' || value.length === 0;
      });
      if (missing.length > 0) {
        return reply.code(400).send({
          error: 'INVALID_CONSUMPTION',
          message: `Missing or empty: ${missing.join(', ')}`,
        });
      }

      const componentId = body.componentId as string;
      if (!batch.components.some((c) => c.id === componentId)) {
        return reply.code(400).send({
          error: 'UNKNOWN_COMPONENT',
          message: `Component ${componentId} is not in batch ${batchId}`,
        });
      }

      // A quantity arriving as a JSON number has already been through IEEE-754.
      if (!/^-?\d+(\.\d+)?$/.test(body.actualQty as string)) {
        return reply.code(400).send({
          error: 'INVALID_QUANTITY',
          message: 'actualQty must be a plain decimal string, not a JSON number',
        });
      }

      const { created } = recordConsumption({
        batchId,
        componentId,
        actualQty: body.actualQty as string,
        unit: body.unit as string,
        lotId: body.lotId as string,
        operatorId: body.operatorId as string,
        ...(body.overridden === undefined ? {} : { overridden: body.overridden }),
        recordedAt: body.recordedAt ?? new Date().toISOString(),
        idempotencyKey: body.idempotencyKey as string,
        receivedAt: new Date().toISOString(),
      });

      return reply.code(created ? 201 : 200).send({
        accepted: true,
        duplicate: !created,
        batchId,
        componentId,
      });
    },
  );

  /**
   * Inspection endpoints. Not part of the OrgaTEX contract — they exist so the
   * write-back is demonstrable as Workbook Step 26 evidence.
   */
  app.get<{ Params: { batchId: string } }>(
    '/api/batches/:batchId/consumption',
    (request) => ({ consumption: consumptionFor(request.params.batchId) }),
  );

  app.get('/api/consumption', () => ({ consumption: allConsumption() }));

  app.post<{ Params: { batchId: string }; Body: { status?: string } }>(
    '/api/batches/:batchId/status',
    (request, reply) => {
      const status = request.body.status;
      const valid = ['QUEUED', 'RELEASED', 'WEIGHING', 'COMPLETE'];
      if (status === undefined || !valid.includes(status)) {
        return reply.code(400).send({
          error: 'INVALID_STATUS',
          message: `status must be one of ${valid.join(', ')}`,
        });
      }
      const ok = setBatchStatus(
        request.params.batchId,
        status as 'QUEUED' | 'RELEASED' | 'WEIGHING' | 'COMPLETE',
      );
      return ok
        ? reply.send({ batchId: request.params.batchId, status })
        : reply.code(404).send({ error: 'BATCH_NOT_FOUND' });
    },
  );
}
