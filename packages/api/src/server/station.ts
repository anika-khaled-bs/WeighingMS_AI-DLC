import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import { openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createAuditLog } from '../audit/audit-log.js';
import { createHttpOrgatexAdapter } from '../adapters/orgatex/http-adapter.js';
import { createSseScaleAdapter } from '../adapters/scale/sse-adapter.js';
import { createHttpScannerAdapter } from '../adapters/scanner/http-adapter.js';
import { createHttpPrinterAdapter } from '../adapters/printer/http-adapter.js';
import { createBatchCache } from '../orgatex/batch-cache.js';
import { createRecipeCache } from '../orgatex/recipe-cache.js';
import { createSyncQueue } from '../orgatex/sync-queue.js';
import { readOrgatexHealth } from '../orgatex/health.js';
import { createScaleService } from '../scale/scale-service.js';
import { createClassifier } from '../scanner/classify.js';
import { createScannerService } from '../scanner/scanner-service.js';
import { createIdentityService } from '../identity/identity-service.js';
import { authorise, type Action } from '../identity/authorisation.js';
import { createBatchService } from '../batch/batch-service.js';
import { createMaterialsService } from '../materials/materials-service.js';
import { createWeighingSession } from '../session/weighing-session.js';
import { createTraceabilityService } from '../traceability/traceability.js';
import { createTicketService } from '../ticketing/ticket-service.js';

/**
 * The station API.
 *
 * ⚠️  **EVERY BUSINESS RULE LIVES BEHIND THIS BOUNDARY (B5).** The browser holds
 * none. Routes return projections with decisions already made — eligibility,
 * confirmability, refusal reasons — so the UI renders answers rather than
 * computing them. A rule in the browser is bypassable by anyone with the network
 * tab open.
 *
 * Quantities cross this boundary as decimal STRINGS (NFR-16).
 */

export interface StationOptions {
  readonly dbFile: string;
  /** Where the dummy devices live. One base URL for all four in this build. */
  readonly devicesBaseUrl: string;
  readonly logger?: boolean;
  /**
   * Enables the operator-seeding route. **Never set in production.**
   *
   * Default is false, so forgetting to set it is safe and setting it is a
   * deliberate act.
   */
  readonly allowSeeding?: boolean;
}

export interface Station {
  readonly app: FastifyInstance;
  readonly db: Db;
  close(): Promise<void>;
}

export function buildStation(options: StationOptions): Station {
  const db = openDatabase({ file: options.dbFile });
  migrate(db);

  const audit = createAuditLog(db);
  const orgatexPort = createHttpOrgatexAdapter({ baseUrl: options.devicesBaseUrl });
  const scalePort = createSseScaleAdapter({ baseUrl: options.devicesBaseUrl });
  const scannerPort = createHttpScannerAdapter({ baseUrl: options.devicesBaseUrl });
  const printerPort = createHttpPrinterAdapter({ baseUrl: options.devicesBaseUrl });

  const batchCache = createBatchCache(db, orgatexPort);
  const recipeCache = createRecipeCache(db, orgatexPort);
  const syncQueue = createSyncQueue(db, orgatexPort, audit);
  const classifier = createClassifier();
  const scanner = createScannerService(scannerPort, classifier, audit);
  const scales = createScaleService(scalePort, audit);
  const identity = createIdentityService(db, audit);
  const batches = createBatchService(db, batchCache, audit);
  const materials = createMaterialsService(db, recipeCache, classifier, audit);
  const session = createWeighingSession(db, materials, scales, audit);
  const trace = createTraceabilityService(db, session, audit, (id) =>
    materials.componentsFor(id).map((c) => ({ componentId: c.componentId, name: c.name })),
  );
  const tickets = createTicketService(db, printerPort, trace, audit);

  const app = Fastify({ logger: options.logger ?? false });

  /**
   * Load the scale registry (D-04).
   *
   * Nothing called `loadRegistry()` before, so `specs` was permanently empty:
   * `routeComponent()` could never select anything and `health()` fell back to
   * printing the raw scale id instead of its label. Started here and also
   * ensured on the select path, so a station that boots before the devices are
   * reachable still recovers without a restart.
   */
  void scales.ensureRegistry().catch((error: unknown) => {
    app.log.warn({ error }, 'scale registry unavailable at startup');
  });

  /** Guard every privileged route through the single decision function. */
  function guard(action: Action, reply: FastifyReply): boolean {
    const decision = authorise(action, identity.currentSession());
    if (!decision.permitted) {
      // 401 for no session, 403 for insufficient role. The UI needs to tell them
      // apart: one sends the operator to log in, the other to find a supervisor.
      reply
        .code(decision.reason === 'NOT_AUTHENTICATED' ? 401 : 403)
        .send({ error: decision.reason, requiredRole: decision.requiredRole });
      return false;
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // Session
  // -------------------------------------------------------------------------

  app.get('/api/session', async () => {
    const current = identity.currentSession();
    // Probed, not cached. This value decides whether the login screen OFFERS
    // manual entry at all (D-12, ADR-8), and a stale `unknown` means the
    // fallback never appears for an operator whose scanner is genuinely dead.
    // The login route itself re-probes before honouring it, so this governs the
    // affordance rather than the authorisation.
    return {
      session: current ?? null,
      scanner: await scanner.refresh(),
    };
  });

  app.post<{ Body: { badgeId?: string; pin?: string } }>(
    '/api/session/login',
    async (request, reply) => {
      const { badgeId, pin } = request.body;
      if (typeof badgeId !== 'string' || typeof pin !== 'string') {
        return reply.code(400).send({ error: 'BADGE_AND_PIN_REQUIRED' });
      }
      const result = await identity.login(badgeId, pin);
      // NOTE: nothing here logs the badge or the PIN.
      return result.ok
        ? reply.send({ session: result.session })
        : reply.code(401).send({ error: result.reason });
    },
  );

  app.post<{ Body: { operatorId?: string; pin?: string } }>(
    '/api/session/login-manual',
    async (request, reply) => {
      const { operatorId, pin } = request.body;
      if (typeof operatorId !== 'string' || typeof pin !== 'string') {
        return reply.code(400).send({ error: 'OPERATOR_AND_PIN_REQUIRED' });
      }
      // Gated on live scanner state (D-12, ADR-8), not on a client-supplied flag:
      // the browser must not be able to assert that the scanner is down.
      const health = await scanner.refresh();
      const result = await identity.loginWithOperatorId(
        operatorId,
        pin,
        health.link === 'available',
      );
      return result.ok
        ? reply.send({ session: result.session })
        : reply.code(result.reason === 'FALLBACK_NOT_AVAILABLE' ? 409 : 401).send({
            error: result.reason,
          });
    },
  );

  app.post('/api/session/logout', () => {
    const current = identity.currentSession();
    if (current !== undefined) identity.logout(current.sessionId);
    return { ok: true };
  });

  // -------------------------------------------------------------------------
  // Batches
  // -------------------------------------------------------------------------

  app.get('/api/queue', async () => {
    /**
     * `refreshQueue()` rather than `refresh()` then `queue()`.
     *
     * The latter is what this route used to do, and it was wrong: it refreshed,
     * DISCARDED the snapshot that knew whether the refresh had succeeded, then
     * re-read the cache — and `BatchCache.read()` reports `servedFromCache: true`
     * unconditionally, because reading the cache is all it does.
     *
     * So the queue claimed to be cached on every single load, and the UI
     * faithfully printed "OrgaTEX unreachable — showing cached data" against a
     * perfectly healthy MES. That is precisely the conflation ADR-3 and FR-34
     * exist to prevent: "this came from the cache" and "the MES is unreachable"
     * are different facts, and an operator who is told the second one when only
     * the first is true stops believing the indicator.
     */
    const view = await batches.refreshQueue();
    return {
      ...view,
      // `undefined` is OMITTED by JSON.stringify, so an optional field silently
      // disappears from the wire while the client's type still claims it exists.
      // Normalised to null at the boundary so the contract is honest.
      entries: view.entries.map((entry) => ({
        ...entry,
        refusalReason: entry.refusalReason ?? null,
      })),
      refreshedAt: view.refreshedAt ?? null,
      ageMs: view.ageMs ?? null,
    };
  });

  app.post<{ Params: { batchId: string }; Body: { input?: 'scan' | 'touch' } }>(
    '/api/batches/:batchId/select',
    async (request, reply) => {
      if (!guard('select-batch', reply)) return reply;
      const current = identity.currentSession();
      if (current === undefined) return reply.code(401).send({ error: 'NOT_AUTHENTICATED' });

      await recipeCache.refresh(request.params.batchId);
      // D-04 selection needs the registry. Ensured here rather than relied on
      // from startup, so a station that booted before the devices were reachable
      // still routes correctly once they are.
      await scales.ensureRegistry();
      const result = batches.select(
        request.params.batchId,
        current.operatorId,
        request.body.input ?? 'touch',
      );
      if (!result.ok) {
        return reply.code(409).send({ error: result.reason });
      }

      /**
       * Record where D-04 disagrees with the MES about which scale to use.
       *
       * Audited once per selection, not per render. The seed recipe agrees on
       * every component, so this should normally be silent — which is exactly
       * why it is worth logging when it is not. A disagreement means either the
       * MES assumes equipment this station does not have, or the selection rule
       * has drifted from the one FCI actually uses (Q15 is still open).
       */
      for (const component of materials.componentsFor(request.params.batchId)) {
        const routed = scales.routeComponent(component.target, component.tare);
        if (routed.ok && routed.scaleId !== component.scaleId) {
          audit.append({
            eventType: 'SCALE_SELECTION_DIVERGED',
            actorId: current.operatorId,
            batchId: request.params.batchId,
            componentId: component.componentId,
            subject: routed.scaleId,
            detail: { rule: 'D-04', chose: routed.scaleId, mesProposed: component.scaleId },
          });
        }
      }

      return reply.send({ context: result.context });
    },
  );

  app.get('/api/active', () => {
    const context = batches.activeContext();
    if (context === undefined) return { context: null, view: null, progress: [] };
    const view = session.view(context.batchId);
    return {
      context,
      view:
        view === undefined
          ? null
          : {
              ...view,
              lotId: view.lotId ?? null,
              containerId: view.containerId ?? null,
              liveQty: view.liveQty ?? null,
              zone: view.zone ?? null,
              remainingQty: view.remainingQty ?? null,
              surplusQty: view.surplusQty ?? null,
            },
      progress: [...session.progress(context.batchId)].map(([componentId, state]) => ({
        componentId,
        state,
      })),
      components: materials.componentsFor(context.batchId).map((c) => ({
        componentId: c.componentId,
        name: c.name,
        code: c.code,
        colour: c.colour,
        sequence: c.sequence,
        unit: c.unit,
      })),
      records: session.recordsFor(context.batchId),
    };
  });

  // -------------------------------------------------------------------------
  // Weighing
  // -------------------------------------------------------------------------

  app.post<{ Body: { payload?: string } }>(
    '/api/weighing/verify',
    (request, reply) => {
      if (!guard('start-component', reply)) return reply;
      const current = identity.currentSession();
      const context = batches.activeContext();
      if (current === undefined || context === undefined) {
        return reply.code(409).send({ error: 'NO_ACTIVE_BATCH' });
      }
      const component = session.activeComponent(context.batchId);
      if (component === undefined) {
        return reply.code(409).send({ error: 'NO_ACTIVE_COMPONENT' });
      }
      const result = materials.verifyIdentity(
        context.batchId,
        component.componentId,
        request.body.payload ?? '',
        current.operatorId,
      );
      return result.ok ? reply.send({ ok: true }) : reply.code(409).send(result);
    },
  );

  app.post<{ Body: { lotId?: string; containerId?: string; entry?: 'scan' | 'manual' } }>(
    '/api/weighing/prepare',
    (request, reply) => {
      if (!guard('start-component', reply)) return reply;
      const current = identity.currentSession();
      const context = batches.activeContext();
      if (current === undefined || context === undefined) {
        return reply.code(409).send({ error: 'NO_ACTIVE_BATCH' });
      }
      const component = session.activeComponent(context.batchId);
      if (component === undefined) {
        return reply.code(409).send({ error: 'NO_ACTIVE_COMPONENT' });
      }

      const entry = request.body.entry ?? 'scan';
      if (typeof request.body.lotId === 'string') {
        materials.captureLot(
          context.batchId, component.componentId, request.body.lotId, entry, current.operatorId,
        );
      }
      if (typeof request.body.containerId === 'string') {
        const outcome = materials.identifyContainer(
          context.batchId, component.componentId, request.body.containerId, entry, current.operatorId,
        );
        if (!outcome.ok) return reply.code(409).send(outcome);
      }
      return reply.send({ state: materials.state(context.batchId, component.componentId) });
    },
  );

  app.post<{ Params: { scaleId: string }; Body: { retare?: boolean } }>(
    '/api/scales/:scaleId/tare',
    async (request, reply) => {
      if (!guard(request.body.retare === true ? 'retare' : 'tare', reply)) return reply;
      const current = identity.currentSession();
      if (current === undefined) return reply.code(401).send({ error: 'NOT_AUTHENTICATED' });

      const result = await scales.tare(
        request.params.scaleId,
        current.operatorId,
        request.body.retare === true,
      );
      if (!result.ok) return reply.code(409).send({ error: result.reason });

      // Apply the measured tare to the active component so the confirmation
      // precondition is satisfied from the device rather than from the UI.
      const context = batches.activeContext();
      const component =
        context === undefined ? undefined : session.activeComponent(context.batchId);
      if (context !== undefined && component !== undefined) {
        materials.applyTare(
          context.batchId, component.componentId, result.tareQty, current.operatorId,
        );
      }
      return reply.send(result);
    },
  );

  app.post<{ Body: { supervisorBadgeId?: string; supervisorPin?: string; reason?: string } }>(
    '/api/weighing/confirm',
    async (request, reply) => {
      if (!guard('confirm-weighing', reply)) return reply;
      const current = identity.currentSession();
      const context = batches.activeContext();
      if (current === undefined || context === undefined) {
        return reply.code(409).send({ error: 'NO_ACTIVE_BATCH' });
      }

      let override: { supervisorId: string; reason: string } | undefined;
      const { supervisorBadgeId, supervisorPin, reason } = request.body;
      if (typeof supervisorBadgeId === 'string' && typeof supervisorPin === 'string') {
        if (typeof reason !== 'string' || reason.trim().length === 0) {
          // An override with no recorded reason gives an auditor nothing.
          return reply.code(400).send({ error: 'OVERRIDE_REASON_REQUIRED' });
        }
        const grant = await identity.stepUp({
          badgeId: supervisorBadgeId,
          pin: supervisorPin,
          action: 'override-tolerance',
          reason,
          operatorId: current.operatorId,
        });
        if (!grant.ok) return reply.code(403).send({ error: 'STEP_UP_REFUSED' });
        override = { supervisorId: grant.supervisorId, reason };
      }

      // The server decides. The UI's disabled button is a convenience, not the
      // control — this path refuses an out-of-tolerance reading whether or not
      // the browser offered the button.
      const result = session.confirm(context.batchId, current.operatorId, override);
      return result.ok
        ? reply.send(result)
        : reply.code(409).send({ error: 'NOT_CONFIRMABLE', blockers: result.blockers });
    },
  );

  app.post('/api/weighing/quit', (_request, reply) => {
    if (!guard('quit-component', reply)) return reply;
    const current = identity.currentSession();
    const context = batches.activeContext();
    if (current === undefined || context === undefined) {
      return reply.code(409).send({ error: 'NO_ACTIVE_BATCH' });
    }
    return reply.send(session.quit(context.batchId, current.operatorId));
  });

  // -------------------------------------------------------------------------
  // Completion and ticket
  // -------------------------------------------------------------------------

  app.post('/api/batches/complete', async (_request, reply) => {
    if (!guard('complete-batch', reply)) return reply;
    const current = identity.currentSession();
    const context = batches.activeContext();
    if (current === undefined || context === undefined) {
      return reply.code(409).send({ error: 'NO_ACTIVE_BATCH' });
    }

    const result = trace.complete(context.batchId, current.operatorId);
    if (!result.ok) {
      return reply.code(409).send({ error: result.reason, outstanding: result.outstanding });
    }

    // Posting and printing are both OFF the critical path. The batch is complete
    // and recorded locally whether or not either succeeds (FR-31, FR-32).
    for (const record of result.summary.records) {
      syncQueue.enqueue({
        batchId: record.batchId,
        componentId: record.componentId,
        actualQty: record.actualQty,
        unit: record.unit,
        lotId: record.lotId,
        operatorId: record.operatorId,
        overridden: record.overridden,
        recordedAt: record.recordedAt,
        idempotencyKey: `${record.batchId}:${record.componentId}`,
      });
    }
    void syncQueue.drain();

    const ticket = tickets.assemble(context.batchId, result.summary, {
      orderId: context.orderId,
      machine: context.machine,
      shade: context.shade,
    });

    return reply.send({
      summary: result.summary,
      ticket,
      preview: tickets.render(ticket),
      pendingSync: syncQueue.pendingCount(),
    });
  });

  app.post<{ Body: { ticketId?: string } }>('/api/tickets/print', async (request, reply) => {
    if (!guard('print-ticket', reply)) return reply;
    const current = identity.currentSession();
    const context = batches.activeContext();
    if (current === undefined || context === undefined) {
      return reply.code(409).send({ error: 'NO_ACTIVE_BATCH' });
    }
    const summary = trace.summary(context.batchId);
    if (summary === undefined) return reply.code(409).send({ error: 'NOTHING_TO_PRINT' });

    const ticket = tickets.assemble(context.batchId, summary, {
      orderId: context.orderId,
      machine: context.machine,
      shade: context.shade,
    });
    const outcome = await tickets.print(ticket, current.operatorId);
    return reply.send(outcome);
  });

  app.post('/api/batches/next', (_request, reply) => {
    batches.clearActive('next-batch');
    return reply.send({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Status strip — FR-34
  // -------------------------------------------------------------------------

  app.get('/api/status', async () => {
    const context = batches.activeContext();
    const component =
      context === undefined ? undefined : session.activeComponent(context.batchId);
    const scaleId = component?.scaleId ?? 'SCALE-3KG';
    const printerStatus = await printerPort.status();
    /**
     * `refresh()`, not `health()`.
     *
     * `health()` returns the LAST PROBED value, and the only other caller is the
     * manual-login route — so on a station where nobody has attempted a manual
     * login, the scanner reported `unknown` forever and the strip showed it red
     * next to a device that was answering perfectly well.
     *
     * FR-34 requires the strip to reflect real device state. A permanently
     * unknown indicator reflects nothing, and it is the indicator ADR-8's
     * fallback is gated on.
     */
    const scannerHealth = await scanner.refresh();

    // Same `undefined` trap the queue route documents: JSON.stringify OMITS
    // undefined, so an optional field vanishes from the wire while the client's
    // type still claims it. `cacheAgeMs` disappearing is what rendered the
    // status strip as "OrgaTEX NaNd ago" before any successful refresh.
    const orgatex = readOrgatexHealth(db, syncQueue);

    return {
      orgatex: {
        ...orgatex,
        lastContactAt: orgatex.lastContactAt ?? null,
        cacheAgeMs: orgatex.cacheAgeMs ?? null,
        lastError: orgatex.lastError ?? null,
      },
      scale: scales.health(scaleId),
      scanner: scannerHealth,
      printer: { ...printerStatus, queued: tickets.queuedCount() },
      // The station's own clock, labelled as such.
      stationTime: new Date().toISOString(),
    };
  });

  // -------------------------------------------------------------------------
  // Live weight — SSE re-broadcast (NFR-01, IR-10)
  // -------------------------------------------------------------------------

  app.get('/api/weight/stream', (request, reply) => {
    const context = batches.activeContext();
    const component =
      context === undefined ? undefined : session.activeComponent(context.batchId);
    if (context === undefined || component === undefined) {
      return reply.code(409).send({ error: 'NO_ACTIVE_COMPONENT' });
    }

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // A buffering proxy would destroy the latency guarantee invisibly (ADR-4).
      'X-Accel-Buffering': 'no',
    });

    const send = (payload: unknown): void => {
      reply.raw.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const watchToken = scales.watch(component.scaleId, (live) => {
      const view = session.view(context.batchId);
      // The projection carries the ZONE, computed server-side. The browser must
      // not recompute it — that would duplicate the core safety rule in the least
      // trustworthy place.
      send({
          liveQty: view?.liveQty ?? null,
          zone: view?.zone ?? null,
          remainingQty: view?.remainingQty ?? null,
          surplusQty: view?.surplusQty ?? null,
          overDose: view?.overDose ?? false,
          blockers: view?.blockers ?? [],
          stable: live.reading.stable,
          transportLagMs: live.transportLagMs,
          // Stamped on send so the browser can measure the render half of the
          // NFR-01 budget against the transport half already spent.
          sentAt: Date.now(),
      });
    });

    /**
     * Tell the browser the scale is gone, rather than merely going quiet.
     *
     * The station discards its own stale reading on silence, but a browser that
     * simply stops receiving frames keeps rendering the last one — which is the
     * stale-value failure the whole design guards against, reintroduced one layer
     * up. An explicit frame is unambiguous.
     *
     * The client ALSO times out (see `subscribeWeight`), because this frame
     * cannot be sent if the connection itself is what failed.
     */
    scales.onSilence(() => {
      send({
        liveQty: null,
        zone: null,
        remainingQty: null,
        surplusQty: null,
        overDose: false,
        blockers: ['SCALE_DISCONNECTED'],
        stable: false,
        transportLagMs: 0,
        sentAt: Date.now(),
      });
    });

    const stop = (): void => {
      // Scoped to this connection's token: when the active component changes the
      // browser opens the new stream before this one finishes closing, and an
      // unscoped stop would kill the replacement.
      scales.stopWatching(watchToken);
    };
    request.raw.on('close', stop);
    request.raw.on('error', stop);
    return reply;
  });

  /**
   * Seed operators for training and end-to-end runs.
   *
   * ⚠️  **SECURITY: opt-in only, and never by default.**
   *
   * A default credential that ships to a real station is a serious vulnerability —
   * it is the single most common way a demo build becomes a production incident.
   * This route exists only when `STATION_SEED_OPERATORS` is explicitly set, it
   * refuses once any operator exists, and it logs loudly that it ran.
   *
   * It does NOT bypass the credential system: it enrols through the same
   * `IdentityService.enrol` and the PINs are scrypt-hashed exactly as any other.
   */
  if (options.allowSeeding === true) {
    app.post<{ Body: { operators?: { operatorId: string; displayName: string; role: 'operator' | 'supervisor'; badgeId: string; pin: string }[] } }>(
      '/api/dev/seed-operators',
      async (request, reply) => {
        const existing = db
          .prepare<[], { n: number }>('SELECT COUNT(*) AS n FROM operator')
          .get();
        if ((existing?.n ?? 0) > 0) {
          // Refuses rather than overwriting: re-seeding a station that already has
          // real operators would silently replace their credentials.
          return reply.code(409).send({ error: 'OPERATORS_ALREADY_ENROLLED' });
        }
        const operators = request.body.operators ?? [];
        for (const operator of operators) {
          await identity.enrol(operator);
        }
        app.log.warn(
          `SEEDED ${String(operators.length)} operators — this build permits seeding and must not reach production`,
        );
        return reply.send({ enrolled: operators.length });
      },
    );
  }

  /**
   * Reset station-owned state between end-to-end tests.
   *
   * ⚠️  Gated behind the same opt-in flag as seeding, and for the same reason: a
   * route that erases weighing records must not exist on a real station.
   *
   * It deletes through raw SQL rather than the repositories because
   * `weighing_record` and `audit_event` are append-only by trigger — which is the
   * point of those triggers, and exactly why a reset needs to be a deliberate,
   * clearly-labelled exception rather than a method on the service.
   */
  if (options.allowSeeding === true) {
    app.post('/api/dev/reset-state', () => {
      db.exec(`
        DROP TRIGGER IF EXISTS weighing_record_no_delete;
        DROP TRIGGER IF EXISTS audit_event_no_delete;
        DELETE FROM weighing_record;
        DELETE FROM audit_event;
        DELETE FROM component_state;
        DELETE FROM active_batch;
        DELETE FROM sync_entry;
        DELETE FROM session;
        DELETE FROM login_attempt;
        DELETE FROM ticket;
        CREATE TRIGGER weighing_record_no_delete
          BEFORE DELETE ON weighing_record
          BEGIN
            SELECT RAISE(ABORT, 'weighing_record is immutable: DELETE is not permitted');
          END;
        CREATE TRIGGER audit_event_no_delete
          BEFORE DELETE ON audit_event
          BEGIN
            SELECT RAISE(ABORT, 'audit_event is append-only: DELETE is not permitted');
          END;
      `);
      scales.stopWatching();
      app.log.warn('STATION STATE RESET — this build permits it and must not reach production');
      return { reset: true };
    });
  }

  app.get('/health', () => ({ status: 'ok', service: 'weighingms-station' }));

  return {
    app,
    db,
    async close() {
      scales.stopWatching();
      await app.close();
      db.close();
    },
  };
}
