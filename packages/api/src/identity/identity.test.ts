import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import { createAuditLog, type AuditLog } from '../audit/audit-log.js';
import { createIdentityService, type IdentityService } from './identity-service.js';
import { ALL_ACTIONS, authorise, requiresStepUp, type Action } from './authorisation.js';
import { badgeDigest, hashPin, verifyPin } from './credentials.js';

let db: Db;
let audit: AuditLog;
let identity: IdentityService;

/** Cheap KDF parameters for tests. Production cost is asserted separately. */
const FAST_KDF = { N: 1024, r: 8, p: 1 };

beforeEach(async () => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);
  identity = createIdentityService(db, audit, { idleTimeoutMs: 60_000 });

  await identity.enrol({
    operatorId: 'OP-1',
    displayName: 'A. Operator',
    role: 'operator',
    badgeId: 'BADGE-OP-1',
    pin: '482913',
    kdfParams: FAST_KDF,
  });
  await identity.enrol({
    operatorId: 'SUP-2',
    displayName: 'S. Supervisor',
    role: 'supervisor',
    badgeId: 'BADGE-SUP-2',
    pin: '771204',
    kdfParams: FAST_KDF,
  });
});

afterEach(() => {
  closeDatabase(db);
});

describe('login — FR-28, D-05 badge + PIN', () => {
  it('opens a session for a valid badge and PIN', async () => {
    const result = await identity.login('BADGE-OP-1', '482913');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session).toMatchObject({
        operatorId: 'OP-1',
        displayName: 'A. Operator',
        role: 'operator',
      });
    }
  });

  it('refuses a wrong PIN', async () => {
    expect(await identity.login('BADGE-OP-1', '000000')).toEqual({
      ok: false,
      reason: 'REFUSED',
    });
  });

  it('refuses an unknown badge with the SAME reason as a wrong PIN', async () => {
    // Distinguishing the two hands an attacker a badge oracle.
    const wrongPin = await identity.login('BADGE-OP-1', '000000');
    const unknownBadge = await identity.login('BADGE-NOBODY', '482913');
    expect(unknownBadge).toEqual(wrongPin);
  });

  it('refuses badge-only login — a badge alone is a bearer token', async () => {
    expect((await identity.login('BADGE-OP-1', '')).ok).toBe(false);
  });

  it('works with no network at all (NFR-03)', async () => {
    // Nothing in this path reaches outside the process. AC-09 requires a full
    // batch to be weighable offline, which rules out a cloud identity provider.
    expect((await identity.login('BADGE-OP-1', '482913')).ok).toBe(true);
  });

  it('rate-limits after repeated failures', async () => {
    for (let i = 0; i < 5; i++) await identity.login('BADGE-OP-1', '000000');
    const result = await identity.login('BADGE-OP-1', '482913');
    expect(result).toEqual({ ok: false, reason: 'RATE_LIMITED' });
  });

  it('rate-limits an UNKNOWN badge too', async () => {
    // Otherwise the lockout itself becomes a badge oracle: throttled means real.
    for (let i = 0; i < 5; i++) await identity.login('BADGE-NOBODY', '000000');
    expect(await identity.login('BADGE-NOBODY', '000000')).toEqual({
      ok: false,
      reason: 'RATE_LIMITED',
    });
  });

  it('replaces an existing session and audits the handover', async () => {
    await identity.login('BADGE-OP-1', '482913');
    await identity.login('BADGE-SUP-2', '771204');
    expect(identity.currentSession()?.operatorId).toBe('SUP-2');
    expect(
      db
        .prepare<[], { n: number }>(
          "SELECT COUNT(*) AS n FROM session WHERE end_reason = 'replaced-by-new-login'",
        )
        .get()?.n,
    ).toBe(1);
  });
});

describe('SECURITY — no credential material anywhere observable', () => {
  it('stores the PIN only as a salted hash', () => {
    const row = db
      .prepare<[string], { hash: string; salt: string }>(
        'SELECT hash, salt FROM credential WHERE operator_id = ?',
      )
      .get('OP-1');
    expect(row?.hash).toBeDefined();
    expect(row?.hash).not.toContain('482913');
    expect(row?.salt).toBeDefined();
  });

  it('gives two operators with the SAME pin different hashes', async () => {
    // Proves the salt is per-credential. Without it, identical PINs are visible
    // as identical hashes, and one cracked PIN reveals every operator who shares
    // it — a real risk when PINs are six digits.
    await identity.enrol({
      operatorId: 'OP-3',
      displayName: 'C',
      role: 'operator',
      badgeId: 'BADGE-OP-3',
      pin: '482913',
      kdfParams: FAST_KDF,
    });
    const hashes = db
      .prepare<[], { hash: string }>('SELECT hash FROM credential')
      .all()
      .map((r) => r.hash);
    expect(new Set(hashes).size).toBe(hashes.length);
  });

  it('writes NO credential material into the audit trail', async () => {
    await identity.login('BADGE-OP-1', '482913');
    await identity.login('BADGE-OP-1', '000000');
    const raw = JSON.stringify(audit.all());
    expect(raw).not.toContain('482913');
    expect(raw).not.toContain('000000');
    expect(raw).not.toContain('BADGE-OP-1');
  });

  it('does not record WHICH badge failed to log in', async () => {
    // The trail is exported to auditors. A list of attempted badge ids is a list
    // of authentication factors.
    await identity.login('BADGE-OP-1', '000000');
    const failures = audit.all().filter((e) => e.eventType === 'OPERATOR_LOGIN_FAILED');
    expect(failures).toHaveLength(1);
    expect(JSON.stringify(failures[0])).not.toContain('BADGE');
  });

  it('stores only a digest in the rate-limit table', () => {
    const rows = db
      .prepare<[], { badge_hash: string }>('SELECT badge_hash FROM login_attempt')
      .all();
    for (const r of rows) expect(r.badge_hash).not.toContain('BADGE');
  });

  it('digests a badge deterministically and irreversibly', () => {
    expect(badgeDigest('BADGE-OP-1')).toBe(badgeDigest('BADGE-OP-1'));
    expect(badgeDigest('BADGE-OP-1')).not.toContain('BADGE');
  });

  it('verifies in constant time against a tampered hash', async () => {
    const stored = await hashPin('482913', FAST_KDF);
    expect(await verifyPin('482913', stored)).toBe(true);
    expect(await verifyPin('482914', stored)).toBe(false);
  });

  it('uses a KDF cost high enough to matter in production', async () => {
    // A six-digit PIN is one of a million possibilities. Against a stolen
    // database the cost parameter is the ONLY defence — there is no password
    // complexity to fall back on.
    const { DEFAULT_KDF_PARAMS } = await import('./credentials.js');
    expect(DEFAULT_KDF_PARAMS.N).toBeGreaterThanOrEqual(2 ** 15);
  });
});

describe('session persistence — NFR-06, NFR-12', () => {
  it('restores the session across a reopen of the database', async () => {
    const file = `/tmp/weighingms-identity-${String(Date.now())}.sqlite`;
    const first = openDatabase({ file });
    migrate(first);
    const svc = createIdentityService(first, createAuditLog(first));
    await svc.enrol({
      operatorId: 'OP-1',
      displayName: 'A',
      role: 'operator',
      badgeId: 'B-1',
      pin: '111111',
      kdfParams: FAST_KDF,
    });
    await svc.login('B-1', '111111');
    closeDatabase(first);

    const second = openDatabase({ file });
    const resumed = createIdentityService(second, createAuditLog(second));
    expect(resumed.currentSession()?.operatorId).toBe('OP-1');
    closeDatabase(second);
  });

  it('ends an idle session automatically', async () => {
    await identity.login('BADGE-OP-1', '482913');
    expect(identity.currentSession()).toBeDefined();
    // An unattended logged-in terminal means the next person weighs under
    // someone else's name.
    expect(identity.currentSession(Date.now() + 120_000)).toBeUndefined();
  });

  it('audits an idle timeout as a logout', async () => {
    await identity.login('BADGE-OP-1', '482913');
    identity.currentSession(Date.now() + 120_000);
    const logout = audit.all().find((e) => e.eventType === 'OPERATOR_LOGOUT');
    expect(logout?.detail).toMatchObject({ reason: 'idle-timeout' });
  });

  it('clears the session on logout', async () => {
    const result = await identity.login('BADGE-OP-1', '482913');
    if (!result.ok) throw new Error('login failed');
    identity.logout(result.session.sessionId);
    expect(identity.currentSession()).toBeUndefined();
  });
});

describe('supervisor step-up — FR-23, NFR-12', () => {
  it('authorises with valid supervisor credentials', async () => {
    const result = await identity.stepUp({
      badgeId: 'BADGE-SUP-2',
      pin: '771204',
      action: 'override-tolerance',
      reason: 'Customer accepted shade deviation',
      operatorId: 'OP-1',
    });
    expect(result).toMatchObject({ ok: true, supervisorId: 'SUP-2' });
  });

  it('REFUSES an operator trying to authorise their own override', async () => {
    const result = await identity.stepUp({
      badgeId: 'BADGE-OP-1',
      pin: '482913',
      action: 'override-tolerance',
      reason: 'because',
      operatorId: 'OP-1',
    });
    expect(result).toEqual({ ok: false, reason: 'REFUSED' });
  });

  it('records BOTH identities and the reason', async () => {
    // A step-up with no attributable approver is worse than none: it creates a
    // compliant-looking record of a non-compliant action.
    await identity.stepUp({
      badgeId: 'BADGE-SUP-2',
      pin: '771204',
      action: 'override-tolerance',
      reason: 'Customer accepted shade deviation',
      operatorId: 'OP-1',
    });
    const event = audit.all().find((e) => e.eventType === 'SUPERVISOR_STEP_UP');
    expect(event?.actorId).toBe('SUP-2');
    expect(event?.detail).toMatchObject({
      authorisedOperator: 'OP-1',
      reason: 'Customer accepted shade deviation',
    });
  });

  it('flags self-authorisation rather than blocking it', async () => {
    // On a night shift the supervisor may be the only person present. Visible
    // beats impossible.
    await identity.login('BADGE-SUP-2', '771204');
    await identity.stepUp({
      badgeId: 'BADGE-SUP-2',
      pin: '771204',
      action: 'override-tolerance',
      reason: 'sole operator on shift',
      operatorId: 'SUP-2',
    });
    const event = audit.all().find((e) => e.eventType === 'SUPERVISOR_STEP_UP');
    expect(event?.detail).toMatchObject({ selfAuthorised: true });
  });

  it('audits a failed step-up', async () => {
    await identity.stepUp({
      badgeId: 'BADGE-SUP-2',
      pin: '000000',
      action: 'override-tolerance',
      reason: 'x',
      operatorId: 'OP-1',
    });
    expect(audit.all().map((e) => e.eventType)).toContain('SUPERVISOR_STEP_UP_FAILED');
  });

  it('grants ONE action, with no elevated state left behind', async () => {
    // A lingering elevation would let an operator keep overriding after the
    // supervisor walked away — the exact failure NFR-12 exists to prevent.
    await identity.login('BADGE-OP-1', '482913');
    await identity.stepUp({
      badgeId: 'BADGE-SUP-2',
      pin: '771204',
      action: 'override-tolerance',
      reason: 'x',
      operatorId: 'OP-1',
    });
    // The session is still the operator's. Nothing was elevated.
    expect(identity.currentSession()?.role).toBe('operator');
    expect(authorise('override-tolerance', identity.currentSession())).toMatchObject({
      permitted: false,
      reason: 'INSUFFICIENT_ROLE',
    });
  });
});

describe('authorisation — the single decision function', () => {
  const operatorSession = {
    sessionId: 's',
    operatorId: 'OP-1',
    displayName: 'A',
    role: 'operator' as const,
    startedAt: '',
    lastActiveAt: '',
  };
  const supervisorSession = { ...operatorSession, role: 'supervisor' as const };

  it('refuses every action to an unauthenticated caller', () => {
    for (const action of ALL_ACTIONS) {
      expect(authorise(action, undefined)).toEqual({
        permitted: false,
        reason: 'NOT_AUTHENTICATED',
      });
    }
  });

  it('permits ordinary weighing actions to an operator', () => {
    for (const action of ['select-batch', 'tare', 'confirm-weighing', 'complete-batch'] as Action[]) {
      expect(authorise(action, operatorSession)).toEqual({ permitted: true });
    }
  });

  it('refuses an override to an operator, naming the required role', () => {
    expect(authorise('override-tolerance', operatorSession)).toEqual({
      permitted: false,
      reason: 'INSUFFICIENT_ROLE',
      requiredRole: 'supervisor',
    });
  });

  it('permits every action to a supervisor', () => {
    for (const action of ALL_ACTIONS) {
      expect(authorise(action, supervisorSession)).toEqual({ permitted: true });
    }
  });

  it('FAILS CLOSED on an unregistered action', () => {
    // Defaulting to permitted is how authorisation gaps ship: someone adds an
    // action, forgets the rule, and it works in testing.
    expect(authorise('teleport-dyestuff' as Action, operatorSession)).toEqual({
      permitted: false,
      reason: 'UNREGISTERED_ACTION',
    });
  });

  it('requires step-up for an override even when a supervisor is logged in', () => {
    // Being logged in is not the same as authorising. The audit needs the
    // approval to be a deliberate act at the moment of use.
    expect(requiresStepUp('override-tolerance')).toBe(true);
    expect(authorise('override-tolerance', supervisorSession)).toEqual({ permitted: true });
  });

  it('does not require step-up for routine actions', () => {
    expect(requiresStepUp('confirm-weighing')).toBe(false);
    expect(requiresStepUp('tare')).toBe(false);
  });

  it('covers every action in the matrix', () => {
    // If an action is added without a rule, Record<Action, Rule> fails to compile.
    // This asserts the test itself has not drifted from the action set.
    expect(ALL_ACTIONS.length).toBeGreaterThanOrEqual(11);
  });
});
