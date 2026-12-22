import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end configuration — Workbook Steps 28 and 29.
 *
 * Runs the **real stack**: dummy devices, the station API, and the built UI. No
 * mocks anywhere. A mocked scale would not exercise the SSE stream, the silence
 * detection, or the render lag these tests exist to measure.
 */
export default defineConfig({
  testDir: './e2e',
  // A five-component batch performs five real pours, each settling over roughly a
  // second and a half.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'docs/evidence/STEP-29-playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    /**
     * A dyehouse panel, not a laptop.
     *
     * `deviceScaleFactor: 1` matters for the NFR-07 measurement: touch targets are
     * asserted in CSS pixels and converted to millimetres at a stated DPI, so a
     * retina factor would silently halve the computed physical size.
     */
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    video: 'on',
    screenshot: 'on',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'station', use: { ...devices['Desktop Chrome'] } }],

  // Started by the harness so the suite is reproducible from a clean checkout.
  webServer: [
    {
      command: 'node packages/dummies/dist/server.js',
      env: { DUMMIES_PORT: '4001' },
      url: 'http://127.0.0.1:4001/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'node packages/api/dist/server/index.js',
      env: {
        STATION_PORT: '4000',
        DEVICES_URL: 'http://127.0.0.1:4001',
        // A fresh database per run: an E2E suite that depends on leftover state
        // from a previous run is not reproducible.
        STATION_DB: '/tmp/weighingms-e2e.sqlite',
        // Enables the seed route. Opt-in by design, so it has to be set here
        // explicitly rather than being on by default — which is the point.
        STATION_SEED_OPERATORS: 'true',
      },
      url: 'http://127.0.0.1:4000/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // `--host 127.0.0.1` is load-bearing: vite preview otherwise binds to
      // `localhost`, which resolves to ::1 first, and the IPv4 health check never
      // connects.
      command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1',
      cwd: 'packages/web',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
