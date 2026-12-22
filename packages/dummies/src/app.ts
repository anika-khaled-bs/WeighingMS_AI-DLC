import Fastify, { type FastifyInstance } from 'fastify';
import { registerOrgatexRoutes } from './orgatex/routes.js';
import { registerScaleRoutes } from './scale/routes.js';
import { registerScannerRoutes } from './scanner/routes.js';
import { registerPrinterRoutes } from './printer/routes.js';
import { registerScenarioRoutes } from './scenario/faults.js';

/**
 * The dummy integration layer.
 *
 * One service carrying all four substitutes (D-08): they share one seed scenario,
 * one control surface and one deployment as a training harness. It runs on its own
 * port, separate from the station API — that separation is what makes the IR-07
 * adapter swap demonstrable rather than notional.
 *
 * Deliberately does NOT depend on 001-weighing-kernel, so a kernel arithmetic bug
 * cannot be masked by a dummy sharing the same arithmetic.
 */
export function buildApp(options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get('/health', () => ({ status: 'ok', service: 'weighingms-dummies' }));

  // Registered first: its onRequest hook must be able to fault the OrgaTEX routes
  // before they handle anything.
  registerScenarioRoutes(app);

  registerOrgatexRoutes(app);
  registerScaleRoutes(app);
  registerScannerRoutes(app);
  registerPrinterRoutes(app);

  return app;
}
