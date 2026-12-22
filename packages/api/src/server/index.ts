import { buildStation } from './station.js';

// eslint-disable-next-line no-restricted-syntax -- TCP port, not a quantity
const PORT = Number(process.env['STATION_PORT'] ?? 4000);
const DEVICES = process.env['DEVICES_URL'] ?? 'http://127.0.0.1:4001';
const DB_FILE = process.env['STATION_DB'] ?? './weighingms.sqlite';

const station = buildStation({
  dbFile: DB_FILE,
  devicesBaseUrl: DEVICES,
  logger: true,
  // Opt-in, never default. A default credential that ships to a real station is
  // how a demo build becomes a production incident.
  allowSeeding: process.env['STATION_SEED_OPERATORS'] === 'true',
});

try {
  await station.app.listen({ port: PORT, host: '127.0.0.1' });
} catch (error) {
  station.app.log.error(error);
  process.exit(1);
}
