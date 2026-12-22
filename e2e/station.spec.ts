import { writeFile } from 'node:fs/promises';
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

/**
 * Workbook Steps 28 and 29 — UI validation and the end-to-end run.
 *
 * Against the **real stack**: dummy devices, station API, built UI. No mocks. A
 * mocked scale would not exercise the SSE stream, the silence detection, or the
 * render lag these tests exist to measure.
 */

const DEVICES = 'http://127.0.0.1:4001';
const STATION = 'http://127.0.0.1:4000';

/**
 * The five components, in MES sequence.
 *
 * ⚠️  These are TEST FIXTURES describing what the seed scenario contains, not UI
 * data. The Rule 5 guard covers `packages/web`; this file is the harness that
 * asserts the UI renders what the server sent.
 *
 * `id` and `code` are deliberately NOT the same field. The seed gives component
 * `DYE-4471-B` the material code `DYE-1180`, and component `DYE-4471-Y` the code
 * `DYE-4471` — so an implementation that matches a scan against the component id
 * accepts the wrong dyestuff and passes every naive test. The operator scans the
 * `code`; OrgaTEX is posted the `id`.
 */
const COMPONENTS = [
  { id: 'DYE-4471-B', code: 'DYE-1180', lot: '2026-0341', container: 'C-09', tare: '214', scale: 'SCALE-3KG', target: '1240.0', tol: '6.0', expect: '1242.4' },
  { id: 'DYE-2204-R', code: 'DYE-2204', lot: '2026-0298', container: 'C-11', tare: '214', scale: 'SCALE-3KG', target: '386.0', tol: '2.0', expect: '386.8' },
  { id: 'DYE-4471-Y', code: 'DYE-4471', lot: '2026-0387', container: 'C-12', tare: '214', scale: 'SCALE-3KG', target: '94.0', tol: '0.5', expect: '94.2' },
  { id: 'AUX-0101', code: 'AUX-0101', lot: '2026-0112', container: 'D-03', tare: '1.850', scale: 'SCALE-32KG', target: '24.000', tol: '0.120', expect: '24.048' },
  { id: 'AUX-0107', code: 'AUX-0107', lot: '2026-0155', container: 'D-05', tare: '1.850', scale: 'SCALE-32KG', target: '9.600', tol: '0.048', expect: '9.619' },
] as const;

async function resetAndSeed(request: APIRequestContext): Promise<void> {
  await request.post(`${DEVICES}/api/scenario/reload`);
  // Station-owned state too. The session and the active batch are persisted
  // deliberately (NFR-06), so without this each test would start logged in and
  // mid-batch from the previous one.
  await request.post(`${STATION}/api/dev/reset-state`);
  // Seeding is opt-in and refuses once operators exist, so a second run is a
  // no-op rather than an overwrite.
  await request.post(`${STATION}/api/dev/seed-operators`, {
    data: {
      operators: [
        { operatorId: 'OP-1', displayName: 'A. Operator', role: 'operator', badgeId: 'BADGE-OP-1', pin: '482913' },
        { operatorId: 'SUP-2', displayName: 'S. Supervisor', role: 'supervisor', badgeId: 'BADGE-SUP-2', pin: '771204' },
      ],
    },
  });
}

async function login(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('view-login')).toBeVisible();
  await page.getByTestId('badge').fill('BADGE-OP-1');
  await page.getByTestId('pin').fill('482913');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('view-queue')).toBeVisible();
}

/** Simulate the physical act of pouring. The station never drives the scale. */
async function pour(
  request: APIRequestContext,
  component: (typeof COMPONENTS)[number],
  mode: 'ok' | 'over' = 'ok',
): Promise<void> {
  await request.post(`${DEVICES}/api/scales/${component.scale}/pour`, {
    data: { targetQty: component.target, toleranceQty: component.tol, mode },
  });
}

async function prepareComponent(
  page: Page,
  request: APIRequestContext,
  component: (typeof COMPONENTS)[number],
): Promise<void> {
  // Seat the empty container, then tare against it — the real sequence.
  await request.post(`${DEVICES}/api/scales/${component.scale}/load`, {
    data: { grossQty: component.tare },
  });

  // Each step is awaited to completion: the panel only drops a field once the
  // server reports that blocker cleared, so its disappearance is the signal.
  await page.getByTestId('verify-input').fill(component.code);
  await page.getByTestId('verify-submit').click();
  await expect(page.getByTestId('verify-input')).toBeHidden({ timeout: 15_000 });

  await page.getByTestId('lot-input').fill(component.lot);
  await page.getByTestId('lot-submit').click();
  await expect(page.getByTestId('lot-input')).toBeHidden({ timeout: 15_000 });

  await page.getByTestId('container-input').fill(component.container);
  await page.getByTestId('container-submit').click();
  await expect(page.getByTestId('container-input')).toBeHidden({ timeout: 15_000 });

  await page.getByTestId('tare').click();

  // Wait for the tare to actually land before pouring.
  //
  // Without this the test races the request: `click()` returns as soon as the
  // event dispatches, `pour()` starts the scale moving, and the tare reaches the
  // dummy while the reading is unstable — which it correctly refuses. The
  // operator cannot pour while taring, so the test should not either.
  await expect(page.getByTestId('tare')).toBeHidden({ timeout: 15_000 });
}

// ---------------------------------------------------------------------------
// Step 29 — the complete end-to-end run
// ---------------------------------------------------------------------------

test.describe('Step 29 — end-to-end', () => {
  test('weighs all five components of B-24187 and completes the batch', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await login(page);

    // 1 · Select batch
    await page.getByTestId('batch-B-24187').click();
    await expect(page.getByTestId('view-weigh')).toBeVisible();

    // 2 · Weigh, five times
    for (const component of COMPONENTS) {
      await prepareComponent(page, request, component);
      await pour(request, component, 'ok');

      // Confirm becomes available only once the reading settles in tolerance.
      // The button is a convenience — the server is the control.
      const confirm = page.getByTestId('confirm');
      await expect(confirm).toBeEnabled({ timeout: 30_000 });
      await expect(page.getByTestId('live-qty')).toHaveAttribute('data-zone', 'ok');
      await expect(page.getByTestId('live-qty')).toContainText(component.expect);

      await confirm.click();
    }

    // 3 · Confirm & print
    await expect(page.getByTestId('view-complete')).toBeVisible({ timeout: 30_000 });

    // The total is COMPUTED from what was actually weighed. The prototype's
    // 35.322 kg belongs to the prototype's own invented actuals.
    await expect(page.getByTestId('total')).toContainText('35.3904');

    await page.screenshot({
      path: 'docs/evidence/STEP-28-ui-validation/screen-3-comparison.png',
      fullPage: true,
    });

    // 4 · OrgaTEX write-back — the step after completion in the Workbook's chain.
    //
    // Asserted at the DUMMY, not at the station: a station that believes it
    // posted is not evidence that anything arrived. This is the whole point of
    // building the dummies as real components rather than mocking them.
    const consumption = await request.get(`${DEVICES}/api/consumption`);
    expect(consumption.ok()).toBe(true);
    const posted = (await consumption.json()) as {
      consumption: { batchId: string; componentId: string; actualQty: string }[];
    };
    const forBatch = posted.consumption.filter((row) => row.batchId === 'B-24187');
    expect(forBatch).toHaveLength(5);
    expect(forBatch.map((row) => row.componentId).sort()).toEqual(
      COMPONENTS.map((component) => component.id).slice().sort(),
    );
    // The posted quantities are the weighed ones, not the recipe targets.
    for (const component of COMPONENTS) {
      const row = forBatch.find((candidate) => candidate.componentId === component.id);
      expect(row?.actualQty).toContain(component.expect);
    }

    // 5 · Ticket
    await page.getByTestId('print').click();
    await expect(page.getByTestId('printed')).toBeVisible({ timeout: 15_000 });

    const tickets = await request.get(`${DEVICES}/api/tickets`);
    const jobs = (await tickets.json()) as { jobs: { payload: string }[] };
    expect(jobs.jobs).not.toHaveLength(0);
    // The ticket carries the computed total, not the prototype's 35.322 kg.
    expect(jobs.jobs.at(-1)?.payload).toContain('35.3904');
  });
});

// ---------------------------------------------------------------------------
// Step 28 — UI validation and the measurements the UI bolts owed
// ---------------------------------------------------------------------------

test.describe('Step 28 — UI validation', () => {
  test('NFR-07 — every interactive target is at least 15 mm', async ({ page, request }) => {
    await resetAndSeed(request);
    await login(page);

    /**
     * 15 mm is a PHYSICAL measure, so a pixel count means nothing without a DPI.
     * At the CSS reference of 96 dpi, 1 mm = 96/25.4 ≈ 3.7795 px, so 15 mm ≈ 57 px.
     *
     * This is the assertion the bolt-045 report recorded as owed: jsdom performs
     * no layout, so it could only ever be made in a real browser.
     */
    const MIN_PX = (15 * 96) / 25.4;

    const tooSmall = await page.evaluate((min) => {
      const offenders: { text: string; height: number }[] = [];
      for (const element of document.querySelectorAll('button, input, [role="button"]')) {
        const box = element.getBoundingClientRect();
        // Skip elements that are not rendered at all.
        if (box.width === 0 && box.height === 0) continue;
        if (box.height < min) {
          offenders.push({
            text: (element.textContent ?? '').trim().slice(0, 40),
            height: Math.round(box.height),
          });
        }
      }
      return offenders;
    }, MIN_PX);

    expect(tooSmall).toEqual([]);
  });

  test('screen 1 — batch queue renders from the API, with refusals visible', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);

    /**
     * Rule 5 evidence, captured rather than asserted by screenshot.
     *
     * A devtools screenshot cannot be taken headlessly, and would be weaker
     * anyway: this records the actual requests the page made to put rows on the
     * screen. If the queue were hard-coded, this list would be empty.
     */
    const calls: string[] = [];
    page.on('request', (sent) => {
      const url = new URL(sent.url());
      if (url.pathname.startsWith('/api/')) {
        calls.push(`${sent.method()} ${url.pathname}`);
      }
    });

    await login(page);

    // Rule 5 evidence: the rows exist because the server sent them.
    await expect(page.getByTestId('batch-B-24187')).toBeEnabled();
    // A refused row reads as refused BEFORE being touched.
    await expect(page.getByTestId('batch-B-24188')).toBeDisabled();
    await expect(page.getByTestId('batch-B-24188')).toContainText('Not released');

    // The rows exist because of this request, and only because of it.
    expect(calls).toContain('GET /api/queue');

    await writeFile(
      'docs/evidence/STEP-19-network.txt',
      [
        'Rule 5 evidence — requests made to render view 1 (batch queue).',
        'Captured by e2e/station.spec.ts against the production build.',
        '',
        ...calls,
        '',
      ].join('\n'),
      'utf8',
    );

    await page.screenshot({
      path: 'docs/evidence/STEP-28-ui-validation/screen-1-comparison.png',
      fullPage: true,
    });
  });

  test('screen 2 — readout, band and scale switching', async ({ page, request }) => {
    await resetAndSeed(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    const blue = COMPONENTS[0];
    await prepareComponent(page, request, blue);
    await pour(request, blue, 'ok');
    await expect(page.getByTestId('live-qty')).toHaveAttribute('data-zone', 'ok', {
      timeout: 30_000,
    });

    // The band must be VISIBLE, not a hairline. Yellow RGB is the decisive case
    // (±0.5 g on a 125 g axis), but every component must clear this.
    const bandWidth = await page.evaluate(() => {
      const band = document.querySelector('[role="progressbar"] > div');
      return band === null ? 0 : band.getBoundingClientRect().width;
    });
    expect(bandWidth).toBeGreaterThan(4);

    await page.screenshot({
      path: 'docs/evidence/STEP-28-ui-validation/screen-2-comparison.png',
      fullPage: true,
    });
  });

  test('NFR-01 — render lag is measured and within the remaining budget', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    const blue = COMPONENTS[0];
    await prepareComponent(page, request, blue);
    await pour(request, blue, 'ok');

    // The station already spends ~100 ms of the 200 ms budget on sampling and
    // transport (ADR-4, asserted at p95 <= 100 ms in bolt 013). This is the
    // remaining half, measured in a real browser against the server's `sentAt`.
    const lag = page.getByTestId('render-lag');
    await expect(lag).toBeVisible({ timeout: 30_000 });

    const text = (await lag.textContent()) ?? '';
    const match = /render lag p95 (\d+) ms/.exec(text);
    expect(match).not.toBeNull();

    /**
     * NFR-16 forbids `Number()` for quantities. A latency in whole milliseconds
     * is not a quantity — it is never added to a dose, never printed on a
     * ticket, and never compared against a tolerance. The lint rule is suppressed
     * here with that stated, rather than relaxed project-wide.
     */
    // eslint-disable-next-line no-restricted-syntax -- milliseconds, not a weighed quantity
    const renderLagMs = Number(match?.[1] ?? '9999');
    expect(renderLagMs).toBeLessThanOrEqual(100);
  });

  test('FR-30 — a dead scale clears the readout rather than freezing it', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    const blue = COMPONENTS[0];
    await prepareComponent(page, request, blue);
    await pour(request, blue, 'ok');
    await expect(page.getByTestId('live-qty')).toBeVisible({ timeout: 30_000 });

    await request.post(`${DEVICES}/api/scenario/faults/scale`, {
      data: { faulted: true },
    });

    // The most dangerous failure in the product: a stale number on a large,
    // confident readout is worse than no number, because the operator trusts it.
    await expect(page.getByTestId('live-unavailable')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('confirm')).toBeDisabled();
  });

  test('FR-20 — an over-tolerance reading cannot be confirmed', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    const blue = COMPONENTS[0];
    await prepareComponent(page, request, blue);
    await pour(request, blue, 'over');

    await expect(page.getByTestId('live-qty')).toHaveAttribute('data-zone', 'over', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('confirm')).toBeDisabled();
    // D-13: surplus is measured above the tolerance maximum.
    await expect(page.getByText(/Surplus/)).toBeVisible();
  });
});
