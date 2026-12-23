/**
 * Start the whole station for a demo: dummy devices, station API, web UI.
 *
 * Three processes have to come up in order, and the station needs an env var set
 * or there are no operators and nobody can log in. Doing that by hand is five
 * steps with one easy mistake in it, so this does it once and checks each tier
 * is actually answering before moving on.
 *
 * ⚠️  DEVELOPMENT AND DEMO ONLY. This passes `STATION_SEED_OPERATORS=true`, which
 * enables the seed and reset routes and plants known PINs. Those routes are
 * opt-in precisely so they cannot reach a real station — a default credential
 * that ships is how a demo build becomes a production incident. Never run this
 * against a real deployment.
 *
 * Usage:
 *   pnpm dev              build, start everything, seed demo operators
 *   pnpm dev --no-build   skip the build (faster when dist/ is current)
 *   pnpm dev --no-seed    start without planting demo credentials
 */
import { spawn } from 'node:child_process';
import process from 'node:process';

const skipBuild = process.argv.includes('--no-build');
const skipSeed = process.argv.includes('--no-seed');

const DUMMIES = 'http://127.0.0.1:4001';
const STATION = 'http://127.0.0.1:4000';
const WEB = 'http://127.0.0.1:5173';

const children = [];

function run(name, command, args, env = {}, cwd = process.cwd()) {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const tag = `[${name}]`;
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8');
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) if (line.trim() !== '') console.log(`${tag} ${line}`);
    });
  }
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`${tag} exited with ${code}`);
      shutdown(1);
    }
  });
  children.push(child);
  return child;
}

function shutdown(code = 0) {
  for (const child of children) child.kill('SIGTERM');
  process.exit(code);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

/** Poll until a tier answers, rather than sleeping and hoping. */
async function waitFor(name, url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        console.log(`  ready  ${name.padEnd(8)} ${url}`);
        return;
      }
    } catch {
      // Not listening yet.
    }
    if (Date.now() > deadline) {
      console.error(`\n${name} did not come up at ${url} within ${timeoutMs / 1000}s`);
      shutdown(1);
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

if (!skipBuild) {
  console.log('building…');
  await new Promise((resolve) => {
    const build = spawn('pnpm', ['-r', 'build'], { stdio: 'inherit' });
    build.on('exit', (code) => {
      if (code !== 0) process.exit(code ?? 1);
      resolve();
    });
  });
}

console.log('\nstarting…');
run('devices', 'node', ['packages/dummies/dist/server.js'], { DUMMIES_PORT: '4001' });
await waitFor('devices', `${DUMMIES}/health`);

run('station', 'node', ['packages/api/dist/server/index.js'], {
  STATION_PORT: '4000',
  DEVICES_URL: DUMMIES,
  STATION_DB: './weighingms.sqlite',
  ...(skipSeed ? {} : { STATION_SEED_OPERATORS: 'true' }),
});
await waitFor('station', `${STATION}/health`);

if (!skipSeed) {
  // Refuses once operators exist, so restarting is a no-op rather than a reset.
  const response = await fetch(`${STATION}/api/dev/seed-operators`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      operators: [
        { operatorId: 'OP-1', displayName: 'A. Operator', role: 'operator', badgeId: 'BADGE-OP-1', pin: '482913' },
        { operatorId: 'SUP-2', displayName: 'S. Supervisor', role: 'supervisor', badgeId: 'BADGE-SUP-2', pin: '771204' },
      ],
    }),
  });
  const body = await response.json();
  console.log(
    body.enrolled === undefined
      ? '  operators already enrolled — existing credentials kept'
      : `  seeded ${body.enrolled} demo operators`,
  );
}

// cwd matters: vite resolves its project root from the working directory, and
// from the repo root it finds no index.html and serves 404 forever.
run('web', 'npx', ['vite', '--port', '5173', '--host', '127.0.0.1'], {}, 'packages/web');
await waitFor('web', WEB);

console.log(`
──────────────────────────────────────────────────────────────
  Open  ${WEB}

  Sign in    badge BADGE-OP-1   PIN 482913
             (supervisor, for overrides: BADGE-SUP-2 / 771204)

  There is no physical scale, so material is poured through the
  dummy device API. With a component active and its container
  tared, run:

    curl -X POST ${DUMMIES}/api/scales/SCALE-3KG/pour \\
      -H 'content-type: application/json' \\
      -d '{"targetQty":"1240.0","toleranceQty":"6.0","mode":"ok"}'

  mode: ok | over | under      scales: SCALE-3KG, SCALE-32KG
  Full walkthrough, including the tare sequence: README.md

  Ctrl-C stops everything.
──────────────────────────────────────────────────────────────
`);
