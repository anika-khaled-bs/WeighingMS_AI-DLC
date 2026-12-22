import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The station API is a separate origin in development. Proxied rather than
 * CORS-enabled so the browser sees one origin, as it will in production where the
 * API serves the built bundle.
 *
 * ⚠️  `server.proxy` and `preview.proxy` are SEPARATE. Configuring only `server`
 * leaves `vite preview` serving the bundle with no API behind it — every request
 * 404s against the static server. Found when the Playwright suite, which runs
 * against `preview`, failed every test at login.
 */
const proxy = {
  '/api': {
    target: 'http://127.0.0.1:4000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
