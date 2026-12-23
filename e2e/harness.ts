import { expect, type Page, type APIRequestContext } from '@playwright/test';

/**
 * Shared end-to-end harness — Workbook Steps 28, 29 and 30.
 *
 * Drives the **real stack**: dummy devices on `:4001`, the station API on
 * `:4000`, the production UI build on `:4173`. No mocks anywhere.
 */

export const DEVICES = 'http://127.0.0.1:4001';
export const STATION = 'http://127.0.0.1:4000';

/**
 * The five components of B-24187, in MES sequence.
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
export const COMPONENTS = [
  { id: 'DYE-4471-B', code: 'DYE-1180', lot: '2026-0341', container: 'C-09', tare: '214', scale: 'SCALE-3KG', target: '1240.0', tol: '6.0', expect: '1242.4' },
  { id: 'DYE-2204-R', code: 'DYE-2204', lot: '2026-0298', container: 'C-11', tare: '214', scale: 'SCALE-3KG', target: '386.0', tol: '2.0', expect: '386.8' },
  { id: 'DYE-4471-Y', code: 'DYE-4471', lot: '2026-0387', container: 'C-12', tare: '214', scale: 'SCALE-3KG', target: '94.0', tol: '0.5', expect: '94.2' },
  { id: 'AUX-0101', code: 'AUX-0101', lot: '2026-0112', container: 'D-03', tare: '1.850', scale: 'SCALE-32KG', target: '24.000', tol: '0.120', expect: '24.048' },
  { id: 'AUX-0107', code: 'AUX-0107', lot: '2026-0155', container: 'D-05', tare: '1.850', scale: 'SCALE-32KG', target: '9.600', tol: '0.048', expect: '9.619' },
] as const;

export type Component = (typeof COMPONENTS)[number];

export async function resetAndSeed(request: APIRequestContext): Promise<void> {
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

/** Clear every injected fault, so one failure test cannot leak into the next. */
export async function clearFaults(request: APIRequestContext): Promise<void> {
  for (const target of ['scale', 'orgatex', 'printer', 'scanner', 'calibration']) {
    await request.post(`${DEVICES}/api/scenario/faults/${target}`, {
      data: { faulted: false },
    });
  }
}

export async function fault(
  request: APIRequestContext,
  target: 'scale' | 'orgatex' | 'printer' | 'scanner' | 'calibration',
): Promise<void> {
  const response = await request.post(`${DEVICES}/api/scenario/faults/${target}`, {
    data: { faulted: true },
  });
  expect(response.ok()).toBe(true);
}

export async function login(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('view-login')).toBeVisible();
  await page.getByTestId('badge').fill('BADGE-OP-1');
  await page.getByTestId('pin').fill('482913');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('view-queue')).toBeVisible();
}

/** Simulate the physical act of pouring. The station never drives the scale. */
export async function pour(
  request: APIRequestContext,
  component: Component,
  mode: 'ok' | 'over' | 'under' = 'ok',
): Promise<void> {
  await request.post(`${DEVICES}/api/scales/${component.scale}/pour`, {
    data: { targetQty: component.target, toleranceQty: component.tol, mode },
  });
}

/**
 * Stop driving the pan. The material stays where it is.
 *
 * Needed before any assertion about tare: the pour drives the NET reading to its
 * landing point, so taring mid-pour is undone on the next tick.
 */
export async function stopPour(
  request: APIRequestContext,
  component: Component,
): Promise<void> {
  const response = await request.delete(`${DEVICES}/api/scales/${component.scale}/pour`);
  expect(response.ok()).toBe(true);
}

export async function prepareComponent(
  page: Page,
  request: APIRequestContext,
  component: Component,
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

/** Log in, open B-24187 and prepare its first component. The common prelude. */
export async function openFirstComponent(
  page: Page,
  request: APIRequestContext,
): Promise<Component> {
  await resetAndSeed(request);
  await clearFaults(request);
  await login(page);
  await page.getByTestId('batch-B-24187').click();
  await expect(page.getByTestId('view-weigh')).toBeVisible();

  const first = COMPONENTS[0];
  await prepareComponent(page, request, first);
  return first;
}
