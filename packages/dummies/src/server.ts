import { buildApp } from './app.js';

const PORT = Number(process.env['DUMMIES_PORT'] ?? 4001);

const app = buildApp({ logger: true });

try {
  await app.listen({ port: PORT, host: '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
