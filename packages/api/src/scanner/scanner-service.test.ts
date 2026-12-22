import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '@weighingms/dummies/app';
import type { FastifyInstance } from 'fastify';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createHttpScannerAdapter } from '../adapters/scanner/http-adapter.js';
import { createClassifier } from './classify.js';
import { createScannerService, type ScannerService } from './scanner-service.js';
import { createIdentityService, type IdentityService } from '../identity/identity-service.js';

let db: Db;
let dummy: FastifyInstance;
let audit: AuditLog;
let scanner: ScannerService;
let identity: IdentityService;

const FAST_KDF = { N: 1024, r: 8, p: 1 };

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);

  dummy = buildApp();
  await dummy.listen({ port: 0, host: '127.0.0.1' });
  const address = dummy.server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  await dummy.inject({ method: 'POST', url: '/api/scenario/reload' });

  scanner = createScannerService(
    createHttpScannerAdapter({ baseUrl: `http://127.0.0.1:${String(address.port)}` }),
    createClassifier(),
    audit,
  );
  identity = createIdentityService(db, audit);
  await identity.enrol({
    operatorId: 'OP-1',
    displayName: 'A. Operator',
    role: 'operator',
    badgeId: 'BADGE-OP-1',
    pin: '482913',
    kdfParams: FAST_KDF,
  });
});

afterEach(async () => {
  await dummy.close();
  closeDatabase(db);
});

const faultScanner = (faulted: boolean): Promise<unknown> =>
  dummy.inject({
    method: 'POST',
    url: '/api/scenario/faults/scanner',
    payload: { faulted },
  });

describe('scanner availability — FR-33, FR-34', () => {
  it('reports available when the device answers', async () => {
    const health = await scanner.refresh();
    expect(health.link).toBe('available');
  });

  it('reports unavailable when the device is faulted', async () => {
    await faultScanner(true);
    expect((await scanner.refresh()).link).toBe('unavailable');
  });

  it('audits going unavailable exactly once', async () => {
    await faultScanner(true);
    await scanner.refresh();
    await scanner.refresh();
    const events = audit.all().filter((e) => e.eventType === 'DEVICE_UNAVAILABLE');
    expect(events).toHaveLength(1);
    expect(events[0]?.subject).toBe('scanner');
  });

  it('audits recovery', async () => {
    await faultScanner(true);
    await scanner.refresh();
    await faultScanner(false);
    await scanner.refresh();
    expect(audit.all().map((e) => e.eventType)).toContain('DEVICE_RECOVERED');
  });

  it('updates health from real scan traffic, not only polling', () => {
    scanner.scanExpecting('B-24187', 'batch');
    expect(scanner.health().link).toBe('available');
  });
});

describe('degradation policy — D-12', () => {
  it('ALWAYS permits touch selection, even with a healthy scanner', async () => {
    // Not a degradation at all: FR-03 permits scan *or* touch, so touch is the
    // second supported input method rather than a concession.
    await scanner.refresh();
    expect(scanner.fallbackPermitted('touch-selection')).toBe(true);
  });

  it('REFUSES manual credential entry while the scanner works', async () => {
    // The gate that keeps the second factor. Without it the manual path becomes
    // the convenient default and badges become decorative.
    await scanner.refresh();
    expect(scanner.fallbackPermitted('manual-credential-entry')).toBe(false);
    expect(scanner.health().manualEntryPermitted).toBe(false);
  });

  it('permits manual credential entry once the scanner is down', async () => {
    await faultScanner(true);
    await scanner.refresh();
    expect(scanner.fallbackPermitted('manual-credential-entry')).toBe(true);
    expect(scanner.health().manualEntryPermitted).toBe(true);
  });

  it('withdraws manual entry again on recovery', async () => {
    await faultScanner(true);
    await scanner.refresh();
    await faultScanner(false);
    await scanner.refresh();
    expect(scanner.fallbackPermitted('manual-credential-entry')).toBe(false);
  });

  it('audits every manual fallback', () => {
    scanner.recordManualFallback('manual-verification', 'OP-1', {
      batchId: 'B-24187',
      componentId: 'DYE-4471-Y',
    });
    const event = audit.all().at(-1);
    expect(event?.detail).toMatchObject({ degraded: true, fallback: 'manual-verification' });
  });
});

describe('manual credential login — D-12, ADR-8', () => {
  it('is REFUSED while the scanner is available', async () => {
    await scanner.refresh();
    const result = await identity.loginWithOperatorId(
      'OP-1',
      '482913',
      scanner.health().link === 'available',
    );
    expect(result).toEqual({ ok: false, reason: 'FALLBACK_NOT_AVAILABLE' });
  });

  it('succeeds when the scanner is down', async () => {
    await faultScanner(true);
    await scanner.refresh();
    const result = await identity.loginWithOperatorId('OP-1', '482913', false);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.session.operatorId).toBe('OP-1');
  });

  it('still requires the PIN — the operator id alone is not enough', async () => {
    // A typed operator id is not secret. The PIN is the only real factor on this
    // path, which is why it cannot be waived.
    expect((await identity.loginWithOperatorId('OP-1', '', false)).ok).toBe(false);
    expect((await identity.loginWithOperatorId('OP-1', '000000', false)).ok).toBe(false);
  });

  it('AUDITS the degraded path distinctly', async () => {
    // An auditor reviewing a batch must be able to see that this operator
    // authenticated with one factor rather than two.
    await identity.loginWithOperatorId('OP-1', '482913', false);
    const event = audit.all().find((e) => e.eventType === 'OPERATOR_LOGIN');
    expect(event?.detail).toMatchObject({
      method: 'manual+pin',
      degraded: true,
      reason: 'scanner unavailable',
    });
  });

  it('distinguishes a badge login from a manual one in the trail', async () => {
    await identity.login('BADGE-OP-1', '482913');
    await identity.loginWithOperatorId('OP-1', '482913', false);
    const methods = audit
      .all()
      .filter((e) => e.eventType === 'OPERATOR_LOGIN')
      .map((e) => (e.detail as { method?: string }).method);
    expect(methods).toEqual(['badge+pin', 'manual+pin']);
  });

  it('is rate-limited HARDER than the badge path', async () => {
    // One factor rather than two, so the same number of guesses buys an attacker
    // more. Three attempts, not five.
    for (let i = 0; i < 3; i++) {
      await identity.loginWithOperatorId('OP-1', '000000', false);
    }
    expect(await identity.loginWithOperatorId('OP-1', '482913', false)).toEqual({
      ok: false,
      reason: 'RATE_LIMITED',
    });
  });

  it('does not leak which operator ids exist', async () => {
    // Same generic refusal as the badge path, for the same reason.
    const unknownOperator = await identity.loginWithOperatorId('OP-NOBODY', '482913', false);
    const wrongPin = await identity.loginWithOperatorId('OP-1', '000000', false);
    expect(unknownOperator).toEqual(wrongPin);
  });

  it('writes no credential material to the trail', async () => {
    await identity.loginWithOperatorId('OP-1', '482913', false);
    await identity.loginWithOperatorId('OP-1', '000000', false);
    const raw = JSON.stringify(audit.all());
    expect(raw).not.toContain('482913');
    expect(raw).not.toContain('000000');
  });

  it('keeps the badge path unaffected', async () => {
    await faultScanner(true);
    await scanner.refresh();
    // The badge path still works if a badge somehow arrives — the fallback is
    // additive, not a replacement.
    expect((await identity.login('BADGE-OP-1', '482913')).ok).toBe(true);
  });
});
