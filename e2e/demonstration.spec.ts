import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import {
  COMPONENTS,
  DEVICES,
  clearFaults,
  login,
  pour,
  prepareComponent,
  resetAndSeed,
  stopPour,
} from './harness.js';

/**
 * Workbook Step 35 — the final demonstration, driven end to end.
 *
 * The Workbook's seven parts, in order, in one pass against the real stack. The
 * point is not another pass/fail run — Steps 29 and 30 already cover the
 * behaviour — it is to produce **one continuous video** of the product doing the
 * thing it was built to do, plus a transcript of what OrgaTEX actually received.
 *
 * Slides are explicitly not the demonstration. This is.
 */

/** Pauses so a human watching the recording can actually read the screen. */
const BEAT = 1_200;

test('Step 35 — full demonstration of B-24187', async ({ page, request }) => {
  const transcript: string[] = [];
  const note = (line: string): void => {
    transcript.push(line);
  };

  await resetAndSeed(request);
  await clearFaults(request);

  // ---------------------------------------------------------------------
  // Part 1 — Batch
  // ---------------------------------------------------------------------
  await login(page);
  await expect(page.getByTestId('batch-B-24187')).toBeEnabled();
  // A refused batch is visibly refused before it is touched.
  await expect(page.getByTestId('batch-B-24188')).toBeDisabled();
  note('Part 1 · Batch queue rendered from GET /api/queue; B-24188 refused as NOT_RELEASED');
  await page.waitForTimeout(BEAT);

  await page.getByTestId('batch-B-24187').click();
  await expect(page.getByTestId('view-weigh')).toBeVisible();
  note('Part 1 · B-24187 selected');

  // ---------------------------------------------------------------------
  // Part 2 — Recipe
  // ---------------------------------------------------------------------
  const rail = page.getByRole('navigation', { name: 'Components' });
  await expect(rail).toBeVisible();
  for (const name of [
    'Remazol Brill. Blue RSPL',
    'Remazol Red RB',
    'Remazol Yellow RGB',
    'Sodium Sulphate',
    'Soda Ash',
  ]) {
    await expect(rail).toContainText(name);
  }
  note('Part 2 · Five components loaded from the OrgaTEX recipe');
  await page.waitForTimeout(BEAT);

  // ---------------------------------------------------------------------
  // Parts 3, 4 and 5 — scales, tolerance, completion
  // ---------------------------------------------------------------------
  for (const [index, component] of COMPONENTS.entries()) {
    await prepareComponent(page, request, component);
    await expect(page.getByText(component.scale).first()).toBeVisible();

    // Part 4, demonstrated on the THIRD component (Yellow RGB, the tightest
    // band at +/-0.5 g): an invalid weight must block confirmation, and only
    // reaching tolerance may unblock it.
    if (index === 2) {
      await pour(request, component, 'over');
      await expect(page.getByTestId('live-qty')).toHaveAttribute('data-zone', 'over', {
        timeout: 30_000,
      });
      await expect(page.getByTestId('confirm')).toBeDisabled();
      note(`Part 4 · ${component.code} over tolerance — confirmation BLOCKED`);
      await page.waitForTimeout(BEAT);

      // Correct it: empty the pan back to the tare and pour again properly.
      await stopPour(request, component);
      await request.post(`${DEVICES}/api/scales/${component.scale}/load`, {
        data: { grossQty: component.tare },
      });
    }

    await pour(request, component, 'ok');
    const confirm = page.getByTestId('confirm');
    await expect(confirm).toBeEnabled({ timeout: 30_000 });
    await expect(page.getByTestId('live-qty')).toContainText(component.expect);

    if (index === 2) {
      note(`Part 4 · ${component.code} within tolerance — confirmation ENABLED`);
    }
    if (index === 3) {
      // Part 3: the scale changes because capacity demands it, not because a
      // label says so (D-04).
      note('Part 3 · Scale switched 3 kg -> 32 kg for Sodium Sulphate');
    }

    await page.waitForTimeout(BEAT);
    await confirm.click();
    note(`Part 5 · ${component.code} confirmed at ${component.expect} ${component.scale === 'SCALE-3KG' ? 'g' : 'kg'}`);
  }

  await expect(page.getByTestId('view-complete')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('total')).toContainText('35.3904');
  note('Part 5 · Batch complete — total 35.3904 kg, COMPUTED from the five records');
  await page.waitForTimeout(BEAT);

  // ---------------------------------------------------------------------
  // Part 6 — Integration
  // ---------------------------------------------------------------------
  const consumption = await request.get(`${DEVICES}/api/consumption`);
  expect(consumption.status()).toBe(200);
  const posted = (await consumption.json()) as {
    consumption: {
      batchId: string;
      componentId: string;
      actualQty: string;
      unit: string;
      lotId: string;
      operatorId: string;
    }[];
  };
  const rows = posted.consumption.filter((r) => r.batchId === 'B-24187');
  expect(rows).toHaveLength(5);

  note('');
  note('Part 6 · OrgaTEX stored transaction — read back from the DUMMY MES,');
  note('         not from the station. A station that believes it posted is not');
  note('         evidence that anything arrived.');
  note('         GET /api/consumption -> 200');
  for (const row of rows) {
    note(`         ${row.componentId.padEnd(12)} ${row.actualQty.padStart(9)} ${row.unit.padEnd(3)} lot ${row.lotId}  by ${row.operatorId}`);
  }

  // ---------------------------------------------------------------------
  // Part 7 — Ticket
  // ---------------------------------------------------------------------
  await page.getByTestId('print').click();
  await expect(page.getByTestId('printed')).toBeVisible({ timeout: 15_000 });

  const tickets = await request.get(`${DEVICES}/api/tickets`);
  const jobs = (await tickets.json()) as { jobs: { ticketId: string; payload: string }[] };
  const ticket = jobs.jobs.at(-1);
  expect(ticket?.payload).toContain('35.3904');

  note('');
  note(`Part 7 · Ticket ${ticket?.ticketId ?? '?'} accepted by the printer:`);
  note('');
  for (const line of (ticket?.payload ?? '').split('\n')) note(`         ${line}`);

  await page.screenshot({
    path: 'docs/evidence/STEP-35-demonstration/part-7-ticket.png',
    fullPage: true,
  });

  await writeFile(
    'docs/evidence/STEP-35-demonstration/transcript.txt',
    `${transcript.join('\n')}\n`,
    'utf8',
  );
});
