import { test, expect } from '@playwright/test';
import {
  COMPONENTS,
  DEVICES,
  STATION,
  clearFaults,
  fault,
  login,
  openFirstComponent,
  pour,
  prepareComponent,
  resetAndSeed,
  stopPour,
} from './harness.js';

/**
 * Workbook Step 30 — failure scenarios.
 *
 * "A functional industrial application cannot only demonstrate success."
 *
 * Every fault here is injected at the **dummy device**, not simulated in the
 * station. That is the whole reason the dummies were built as real components
 * (Rule 5): a mocked failure proves the mock, whereas a faulted device proves
 * the station's own handling of a device that has genuinely stopped answering.
 *
 * Each test clears every fault first. A leaked fault would make the next test
 * pass or fail for the wrong reason, which is worse than no test.
 */

const LAST = COMPONENTS[COMPONENTS.length - 1] as (typeof COMPONENTS)[number];

test.describe('Step 30 — failure scenarios', () => {
  // -------------------------------------------------------------------------
  // Devices
  // -------------------------------------------------------------------------

  test('scale unavailable — fails safe, and the readout goes blank not stale', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);
    await pour(request, blue, 'ok');
    await expect(page.getByTestId('live-qty')).toBeVisible({ timeout: 30_000 });

    await fault(request, 'scale');

    // The dangerous failure is a stale number, not a missing one: a large,
    // confident readout is trusted. Blank is the safe state.
    await expect(page.getByTestId('live-unavailable')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('live-qty')).toBeHidden();
    await expect(page.getByTestId('confirm')).toBeDisabled();
    await expect(page.getByTestId('blockers')).toContainText('Scale not responding');

    // And it recovers without a restart.
    await clearFaults(request);
    await expect(page.getByTestId('live-qty')).toBeVisible({ timeout: 30_000 });
  });

  test('scale out of calibration — refuses to weigh and names the remedy', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);
    await pour(request, blue, 'ok');
    await expect(page.getByTestId('live-qty')).toBeVisible({ timeout: 30_000 });

    await fault(request, 'calibration');

    // FR-14. An uncalibrated scale still reports numbers, which is exactly why
    // this must be refused rather than trusted.
    await expect(page.getByTestId('blockers')).toContainText('out of calibration', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('confirm')).toBeDisabled();
  });

  test('OrgaTEX unavailable — the queue is served from cache and says so', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await clearFaults(request);
    // Warm the cache through a successful read first. A cache that was never
    // populated is a different scenario (and a harder refusal).
    await login(page);
    await expect(page.getByTestId('batch-B-24187')).toBeEnabled();

    await fault(request, 'orgatex');
    await page.reload();

    // DR-03 / ADR-3: cached data is never authoritative, so it is never shown
    // silently. The operator is told what they are looking at.
    await expect(page.getByText(/OrgaTEX unreachable/)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('batch-B-24187')).toBeVisible();
  });

  test('OrgaTEX unavailable at completion — the batch still completes, posting queues', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await clearFaults(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    for (const component of COMPONENTS) {
      await prepareComponent(page, request, component);
      await pour(request, component, 'ok');
      const confirm = page.getByTestId('confirm');
      await expect(confirm).toBeEnabled({ timeout: 30_000 });

      // Kill OrgaTEX before the LAST confirmation, so completion and write-back
      // both happen while it is down.
      if (component.id === LAST.id) {
        await fault(request, 'orgatex');
      }
      await confirm.click();
    }

    // NFR-03 / AC-09: weighing does not stop because the MES is unreachable.
    // The work is recorded locally and the posting is queued.
    await expect(page.getByTestId('view-complete')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('total')).toContainText('35.3904');
    await expect(page.getByText(/waiting to reach OrgaTEX/)).toBeVisible();

    // "Recorded locally" and "accepted by OrgaTEX" are DIFFERENT states, and the
    // queue is the proof: the station did not quietly claim success.
    const status = await request.get(`${STATION}/api/status`);
    expect(status.ok()).toBe(true);
    const health = (await status.json()) as {
      orgatex: { link: string; pendingSyncCount: number };
    };
    expect(health.orgatex.pendingSyncCount).toBe(COMPONENTS.length);

    /**
     * NOT asserted: that `link` stops reading "connected".
     *
     * My first version required that, and it failed. The product is right.
     * `link` describes the READ path and is derived from the last refresh of the
     * batch cache (ADR-3) — at this instant the station has not attempted a read
     * since OrgaTEX died, so it has no evidence the read path is down, and
     * claiming otherwise would be a guess. The failed WRITE path is reported
     * separately and precisely, as a pending count.
     *
     * Collapsing the two into one indicator is what FR-34 exists to prevent: the
     * operator needs to tell "running on stale recipes" from "work not yet in the
     * MES", because the responses differ. So the assertion that matters is that
     * the operator is TOLD, which is the strip segment below.
     */
    await expect(page.getByText('Pending sync')).toBeVisible();
  });

  test('printer unavailable — the ticket queues and the batch stays complete', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await clearFaults(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    for (const component of COMPONENTS) {
      await prepareComponent(page, request, component);
      await pour(request, component, 'ok');
      await expect(page.getByTestId('confirm')).toBeEnabled({ timeout: 30_000 });
      await page.getByTestId('confirm').click();
    }
    await expect(page.getByTestId('view-complete')).toBeVisible({ timeout: 30_000 });

    await fault(request, 'printer');
    await page.getByTestId('print').click();

    // FR-32. Printing is OFF the critical path: a dead printer must not call
    // into question a batch that is weighed, recorded and posted.
    await expect(page.getByTestId('print-queued')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('total')).toContainText('35.3904');
  });

  // -------------------------------------------------------------------------
  // Weighing
  // -------------------------------------------------------------------------

  test('over tolerance — cannot confirm, and the surplus is stated', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);
    await pour(request, blue, 'over');

    await expect(page.getByTestId('live-qty')).toHaveAttribute('data-zone', 'over', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('confirm')).toBeDisabled();
    // D-13: surplus is measured above the tolerance maximum, per the brief —
    // NOT above target, which is what the prototype shows (Finding 10.1).
    await expect(page.getByText(/Surplus/)).toBeVisible();
  });

  test('under tolerance — cannot confirm, and still-to-weigh stays positive', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);
    await pour(request, blue, 'under');

    await expect(page.getByTestId('live-qty')).toHaveAttribute('data-zone', 'under', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('confirm')).toBeDisabled();
    // An under-dose is RECOVERABLE — the operator adds more. That is the whole
    // difference from an over-dose, and the screen has to show which it is.
    await expect(page.getByTestId('blockers')).toContainText('Outside tolerance');
  });

  test('invalid weight — a load beyond capacity is refused, not scaled', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);

    // 3 kg scale, 4 kg load. A scale cannot report what it cannot measure, and
    // the station must not accept a saturated reading as a weighing.
    await request.post(`${DEVICES}/api/scales/${blue.scale}/load`, {
      data: { grossQty: '4000' },
    });

    await expect(page.getByTestId('blockers')).toContainText('exceeds scale capacity', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('confirm')).toBeDisabled();
  });

  // -------------------------------------------------------------------------
  // Operator actions
  // -------------------------------------------------------------------------

  test('re-tare — the net reading returns to zero with the load still present', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);
    await pour(request, blue, 'ok');

    // Wait for CONFIRM to enable, not merely for the zone to read ok.
    //
    // The zone turns ok as soon as the reading enters the band, while the scale
    // is still settling. A tare arriving then is refused as SCALE_UNSTABLE — one
    // 409, and the reading simply never changes for the rest of the timeout,
    // which looks exactly like a broken re-tare. Confirm enabling means every
    // blocker is clear, stability included.
    await expect(page.getByTestId('confirm')).toBeEnabled({ timeout: 30_000 });

    // The operator has finished pouring before reaching for re-tare.
    await stopPour(request, blue);

    await page.getByTestId('retare').click();

    // Re-tare zeroes the NET against whatever is on the pan. The dyestuff has
    // not been removed, so a gross reading would still show ~1242 g — seeing
    // zero is what proves the tare was applied rather than the pan emptied.
    await expect(page.getByTestId('live-qty')).toContainText('0.0', { timeout: 30_000 });
    await expect(page.getByTestId('live-qty')).not.toHaveAttribute('data-zone', 'ok');
  });

  test('quit — abandons the component without recording it, and is not re-tare', async ({
    page,
    request,
  }) => {
    const blue = await openFirstComponent(page, request);
    await pour(request, blue, 'ok');
    await expect(page.getByTestId('confirm')).toBeEnabled({ timeout: 30_000 });

    await page.getByTestId('quit').click();

    /**
     * Quit is scoped to the COMPONENT, not the batch.
     *
     * My first version of this test asserted a return to the batch queue and
     * failed. The product was right and the test was wrong: story 006 requires
     * that the component "returns to pending" with "verification, lot, container
     * and tare re-established", and puts abandoning a whole batch explicitly out
     * of scope — "not specified; not invented here".
     *
     * So the batch stays open and the weigh view stays up. What resets is the
     * component's preparation, which is the difference from re-tare that the
     * prototype cannot express (Finding 3.2): re-tare keeps verification, lot
     * and container; quit discards all four.
     */
    await expect(page.getByTestId('view-weigh')).toBeVisible();
    await expect(page.getByTestId('blockers')).toContainText('Scan the dyestuff', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('blockers')).toContainText('Capture the lot');
    await expect(page.getByTestId('blockers')).toContainText('Identify the container');
    await expect(page.getByTestId('blockers')).toContainText('Tare the scale');
    await expect(page.getByTestId('confirm')).toBeDisabled();

    // DR-02: nothing was confirmed, so nothing is recorded anywhere.
    const consumption = await request.get(`${DEVICES}/api/consumption`);
    const posted = (await consumption.json()) as { consumption: { batchId: string }[] };
    expect(posted.consumption.filter((row) => row.batchId === 'B-24187')).toHaveLength(0);
  });

  test('incomplete batch — completion is refused and names what is outstanding', async ({
    page,
    request,
  }) => {
    await resetAndSeed(request);
    await clearFaults(request);
    await login(page);
    await page.getByTestId('batch-B-24187').click();

    // Weigh ONE component of five, then try to finish.
    const blue = COMPONENTS[0];
    await prepareComponent(page, request, blue);
    await pour(request, blue, 'ok');
    await expect(page.getByTestId('confirm')).toBeEnabled({ timeout: 30_000 });
    await page.getByTestId('confirm').click();

    // Asserted at the API, because the UI correctly offers no route to it — the
    // guard has to hold for a caller that is not the UI (boundary B5).
    const response = await request.post(`${STATION}/api/batches/complete`, { data: {} });
    expect(response.status()).toBe(409);
    const body = (await response.json()) as {
      error: string;
      outstanding?: string[];
    };
    expect(body.error).toBe('INCOMPLETE');
    // Naming them matters: "cannot complete" with no list is an operator stuck
    // at a machine with no next action.
    expect(body.outstanding).toHaveLength(4);
  });
});
