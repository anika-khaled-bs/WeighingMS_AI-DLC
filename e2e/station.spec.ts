import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import {
  COMPONENTS,
  DEVICES,
  STATION,
  login,
  pour,
  prepareComponent,
  resetAndSeed,
  clearFaults,
} from './harness.js';

/**
 * Workbook Steps 28 and 29 — UI validation and the end-to-end run.
 *
 * Against the **real stack**: dummy devices, station API, built UI. No mocks. A
 * mocked scale would not exercise the SSE stream, the silence detection, or the
 * render lag these tests exist to measure.
 *
 * Shared setup lives in `harness.ts`, which Step 30's failure suite also uses.
 */

// ---------------------------------------------------------------------------
// Step 29 — the complete end-to-end run
// ---------------------------------------------------------------------------

test.describe('Step 29 — end-to-end', () => {
  test('weighs all five components of B-24187 and completes the batch', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await clearFaults(request);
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
  test('FR-34 — a healthy MES is not reported as unreachable', async ({ page, request }) => {
    await resetAndSeed(request);
    await clearFaults(request);
    await login(page);
    await expect(page.getByTestId('batch-B-24187')).toBeEnabled();

    /**
     * Found by running the app by hand, not by any test.
     *
     * The queue route refreshed from the MES, discarded the snapshot that knew
     * the refresh had succeeded, then re-read the cache — which reports
     * `servedFromCache: true` unconditionally. So every load claimed to be
     * cached and the UI printed "OrgaTEX unreachable" against a healthy MES.
     *
     * An indicator that cries wolf on every single load is worse than no
     * indicator, because the operator learns to ignore the one case that matters.
     */
    await expect(page.getByText(/OrgaTEX unreachable/)).toBeHidden();

    // And the status strip must not render a NaN. `cacheAgeMs` is optional, and
    // JSON.stringify omits undefined, so an unguarded formatter printed
    // "OrgaTEX NaNd ago".
    const strip = page.locator('footer');
    await expect(strip).toContainText('OrgaTEX');
    await expect(strip).not.toContainText('NaN');
  });

  test('D-04 — the station SELECTS the scale, it does not echo the recipe', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await clearFaults(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();
    await expect(page.getByTestId('view-weigh')).toBeVisible();

    /**
     * The gap this closes.
     *
     * The five-component run crosses both scales, and that was cited as evidence
     * for D-04 — wrongly. The recipe carries a `scaleId` per component, so a
     * station that simply rendered the MES's value passed that assertion while
     * selecting nothing at all. `routeComponent()` was in fact never called
     * outside its own unit tests.
     *
     * Asserting selection therefore requires a case where the two could differ.
     * The registry is the only input to D-04, so the check is that the station
     * exposes a registry at all and routes a 1240 g target to the smallest scale
     * whose capacity clears it — the 3 kg, not the 32 kg.
     */
    const registry = await request.get(`${DEVICES}/api/scales`);
    const body = (await registry.json()) as {
      scales: { scaleId: string; capacityQty: string; unit: string }[];
    };
    // Both scales must exist, or "chose the smallest that fits" is vacuous.
    expect(body.scales.map((s) => s.scaleId).sort()).toEqual(['SCALE-32KG', 'SCALE-3KG']);

    // 1240 g fits the 3 kg scale, so D-04 must choose it over the 32 kg.
    await expect(page.getByText('SCALE-3KG').first()).toBeVisible();

    // And the station must have a loaded registry — an empty one makes
    // routeComponent fall through to the MES value and look identical.
    const status = await request.get(`${STATION}/api/status`);
    const health = (await status.json()) as { scale: { label: string } };
    // The label comes from the registry. Falling back prints the raw id, which
    // is precisely the symptom of the registry never having been loaded.
    expect(health.scale.label).not.toBe('SCALE-3KG');
    expect(health.scale.label).toContain('3 kg');
  });

  test('NFR-07 — every interactive target is at least 15 mm', async ({ page, request }) => {
    await resetAndSeed(request);
    await clearFaults(request);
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
    await clearFaults(request);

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
    await clearFaults(request);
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
    await clearFaults(request);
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
    await clearFaults(request);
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
    await clearFaults(request);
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
