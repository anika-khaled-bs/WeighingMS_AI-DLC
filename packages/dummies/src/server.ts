import { buildApp } from './app.js';

// A TCP port is not a quantity. `coding-standards.md`: "Non-quantities are ordinary
// numbers — array indices, component sequence, counts, pixel values, sampling
// intervals." The lint selector cannot distinguish a port from a weight, so the
// exception is made explicit and reviewable here rather than by weakening the rule.
// NFR-16 is unaffected.
// eslint-disable-next-line no-restricted-syntax -- TCP port, not a quantity
const PORT = Number(process.env['DUMMIES_PORT'] ?? 4001);

const app = buildApp({ logger: true });

try {
  await app.listen({ port: PORT, host: '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
