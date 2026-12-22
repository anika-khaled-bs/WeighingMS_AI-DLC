import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // These are integration tests against a real HTTP server and a real SSE
    // socket. A five-component batch performs five pours, each settling over
    // roughly a second and a half, so the 5 s default is not enough.
    //
    // Raised rather than mocked: a mocked scale would not exercise the stream
    // parsing, the silence detection, or the transport lag these tests measure.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
