import type { FastifyInstance, FastifyReply } from 'fastify';
import {
  SCALES,
  SimulatedScale,
  TICK_INTERVAL_MS,
  type PourMode,
  type ScaleId,
} from './model.js';

/**
 * Dummy Scale — the balance substitute.
 *
 * ⚠️  A TRAINING CONTRACT, not a claim about the real instrument interface.
 *
 * Endpoints per Workbook Step 16:
 *   GET  /api/scales
 *   GET  /api/scales/:scaleId/status
 *   GET  /api/scales/:scaleId/weight
 *   POST /api/scales/:scaleId/tare
 *
 * Plus the one the station actually consumes:
 *   GET  /api/scales/:scaleId/stream   (SSE, >= 10 Hz)
 *
 * NFR-01 caps displayed lag at 200 ms and IR-10 requires >= 10 readings/second. At
 * 10 Hz the sampling interval alone is 100 ms, leaving ~100 ms for transport and
 * render — which is why this is SSE and not polling.
 */

const scales = new Map<ScaleId, SimulatedScale>(
  SCALES.map((spec) => [spec.scaleId, new SimulatedScale(spec)]),
);

export function resetScales(): void {
  for (const scale of scales.values()) scale.reset();
}

export function getScale(scaleId: string): SimulatedScale | undefined {
  return scales.get(scaleId as ScaleId);
}

function notFound(reply: FastifyReply, scaleId: string): FastifyReply {
  return reply
    .code(404)
    .send({ error: 'SCALE_NOT_FOUND', message: `No scale ${scaleId}` });
}

export function registerScaleRoutes(app: FastifyInstance): void {
  app.get('/api/scales', () => ({ scales: SCALES }));

  app.get<{ Params: { scaleId: string } }>(
    '/api/scales/:scaleId/status',
    (request, reply) => {
      const scale = getScale(request.params.scaleId);
      if (scale === undefined) return notFound(reply, request.params.scaleId);
      const reading = scale.tick();
      return reply.send({
        ...scale.spec,
        connected: reading.connected,
        inCalibration: reading.inCalibration,
        stable: reading.stable,
        overRange: reading.overRange,
      });
    },
  );

  app.get<{ Params: { scaleId: string } }>(
    '/api/scales/:scaleId/weight',
    (request, reply) => {
      const scale = getScale(request.params.scaleId);
      if (scale === undefined) return notFound(reply, request.params.scaleId);
      return reply.send(scale.tick());
    },
  );

  app.post<{ Params: { scaleId: string } }>(
    '/api/scales/:scaleId/tare',
    (request, reply) => {
      const scale = getScale(request.params.scaleId);
      if (scale === undefined) return notFound(reply, request.params.scaleId);
      const reading = scale.tick();
      if (!reading.connected) {
        return reply
          .code(409)
          .send({ error: 'SCALE_DISCONNECTED', message: 'Cannot tare a disconnected scale' });
      }
      if (!reading.stable) {
        // Taring a moving value would bake the movement into the tare.
        return reply
          .code(409)
          .send({ error: 'SCALE_UNSTABLE', message: 'Cannot tare while the reading is moving' });
      }
      return reply.send(scale.tare());
    },
  );

  /**
   * Scenario control for the pour. Not part of any real scale's interface — it is
   * how a demo drives material onto the pan without a human pouring powder.
   */
  app.post<{
    Params: { scaleId: string };
    Body: { targetQty?: string; toleranceQty?: string; mode?: PourMode };
  }>('/api/scales/:scaleId/pour', (request, reply) => {
    const scale = getScale(request.params.scaleId);
    if (scale === undefined) return notFound(reply, request.params.scaleId);
    const { targetQty, toleranceQty, mode } = request.body;
    if (typeof targetQty !== 'string' || typeof toleranceQty !== 'string') {
      return reply.code(400).send({
        error: 'INVALID_POUR',
        message: 'targetQty and toleranceQty are required decimal strings',
      });
    }
    scale.startPour(targetQty, toleranceQty, mode ?? 'ok');
    return reply.send({ pouring: true, mode: mode ?? 'ok' });
  });

  /**
   * Stop driving the pan, leaving the material on it.
   *
   * The model has always had `stopPour`, but nothing exposed it, so a scenario
   * could start a pour and never end it. That made re-tare impossible to
   * demonstrate: the pour drives the **net** reading to its landing point, so a
   * tare mid-pour is undone on the next tick and the reading climbs straight
   * back to where it was. The operator has in fact stopped pouring by then, and
   * a scale that cannot be told so is not a faithful dummy.
   */
  app.delete<{ Params: { scaleId: string } }>(
    '/api/scales/:scaleId/pour',
    (request, reply) => {
      const scale = getScale(request.params.scaleId);
      if (scale === undefined) return notFound(reply, request.params.scaleId);
      scale.stopPour();
      return reply.send({ pouring: false });
    },
  );

  app.post<{ Params: { scaleId: string }; Body: { grossQty?: string } }>(
    '/api/scales/:scaleId/load',
    (request, reply) => {
      const scale = getScale(request.params.scaleId);
      if (scale === undefined) return notFound(reply, request.params.scaleId);
      if (typeof request.body.grossQty !== 'string') {
        return reply
          .code(400)
          .send({ error: 'INVALID_LOAD', message: 'grossQty must be a decimal string' });
      }
      scale.setGross(request.body.grossQty);
      return reply.send(scale.tick());
    },
  );

  /**
   * The live weight stream (FR-15, IR-10).
   *
   * Server-sent events. One-directional, auto-reconnecting, no sub-protocol —
   * commands go over plain HTTP. Chosen over WebSocket in the ADR for bolt 013
   * precisely because nothing flows upstream on this channel.
   *
   * The stream is NEVER logged: at 20 Hz it would flood the log and bury real events
   * (`coding-standards.md`).
   */
  app.get<{ Params: { scaleId: string } }>(
    '/api/scales/:scaleId/stream',
    (request, reply) => {
      const scale = getScale(request.params.scaleId);
      if (scale === undefined) return notFound(reply, request.params.scaleId);

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });

      const timer = setInterval(() => {
        const reading = scale.tick();
        // A disconnected scale emits nothing at all. Silence is the signal: the
        // station detects loss by sample-arrival timeout, which is also how it would
        // detect a real instrument being unplugged.
        if (!reading.connected) return;
        reply.raw.write(`data: ${JSON.stringify(reading)}\n\n`);
      }, TICK_INTERVAL_MS);

      const stop = (): void => {
        clearInterval(timer);
      };
      request.raw.on('close', stop);
      request.raw.on('error', stop);

      return reply;
    },
  );
}
