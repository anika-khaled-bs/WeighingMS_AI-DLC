import { randomUUID } from 'node:crypto';
import type { Db } from '../db/connection.js';
import type { AuditLog } from '../audit/audit-log.js';
import {
  badgeDigest,
  hashPin,
  verifyPin,
  wasteTimeLikeVerification,
  type KdfParams,
  type StoredCredential,
} from './credentials.js';

/**
 * Operator identity — FR-28, NFR-12, D-03, D-05.
 *
 * Local-only authentication. NFR-03 requires a full batch to be weighable while
 * OrgaTEX is unreachable, and AC-09 makes that explicit, so no cloud identity
 * provider can be in the path. See ADR-5.
 *
 * ⚠️  **No method here ever returns, logs or audits a PIN, a hash or a salt.**
 */

export type Role = 'operator' | 'supervisor';

export interface Operator {
  readonly operatorId: string;
  readonly displayName: string;
  readonly role: Role;
  readonly badgeId: string;
  readonly enabled: boolean;
}

export interface Session {
  readonly sessionId: string;
  readonly operatorId: string;
  readonly displayName: string;
  readonly role: Role;
  readonly startedAt: string;
  readonly lastActiveAt: string;
}

/**
 * Login outcome.
 *
 * **There is exactly one failure value.** Distinguishing "unknown badge" from
 * "wrong PIN" would hand an attacker a badge oracle; the caller gets `REFUSED` and
 * nothing more, whatever actually went wrong.
 */
export type LoginResult =
  | { readonly ok: true; readonly session: Session }
  | {
      readonly ok: false;
      readonly reason: 'REFUSED' | 'RATE_LIMITED' | 'FALLBACK_NOT_AVAILABLE';
    };

/** How the operator identified themselves. Recorded on every session. */
export type LoginMethod = 'badge+pin' | 'manual+pin';

/** Failed attempts within the window before a badge is throttled. */
const MAX_FAILED_ATTEMPTS = 5;
/**
 * The manual path is throttled harder.
 *
 * It is one factor rather than two, so the same number of guesses buys an
 * attacker more. Three attempts is enough for a mistyped PIN and not enough for
 * a search.
 */
const MAX_FAILED_ATTEMPTS_MANUAL = 3;
const RATE_LIMIT_WINDOW_MS = 5 * 60_000;
/** Sessions end automatically after this long without activity (NFR-12). */
const DEFAULT_IDLE_TIMEOUT_MS = 15 * 60_000;

interface OperatorRow {
  readonly operator_id: string;
  readonly display_name: string;
  readonly role: string;
  readonly badge_id: string;
  readonly enabled: number;
}

interface CredentialRow {
  readonly kdf: string;
  readonly salt: string;
  readonly hash: string;
  readonly params: string;
}

interface SessionRow {
  readonly session_id: string;
  readonly operator_id: string;
  readonly started_at: string;
  readonly last_active_at: string;
}

export interface IdentityService {
  /** Provision an operator. Administration is out of scope; this is for setup. */
  enrol(input: {
    operatorId: string;
    displayName: string;
    role: Role;
    badgeId: string;
    pin: string;
    kdfParams?: KdfParams;
  }): Promise<Operator>;

  login(badgeId: string, pin: string, now?: number): Promise<LoginResult>;

  /**
   * Degraded login for a dead scanner — D-12, ADR-8.
   *
   * ⚠️  **WEAKER THAN BADGE + PIN, AND DELIBERATELY SO.**
   *
   * Badge + PIN is two factors: something held and something known. A typed
   * operator id is neither secret nor held — it is printed on rosters and known
   * to colleagues — so this path is effectively **one factor**.
   *
   * It exists because a peripheral failure that halts production fails NFR-05.
   * The trade is bounded three ways: it is refused unless the scanner is actually
   * unavailable, it is rate-limited harder, and every use is audited distinctly
   * so an auditor can see which logins took the degraded path.
   */
  loginWithOperatorId(
    operatorId: string,
    pin: string,
    scannerAvailable: boolean,
    now?: number,
  ): Promise<LoginResult>;
  logout(sessionId: string, reason?: string): void;
  /** The active session, if any, after applying the idle timeout. */
  currentSession(now?: number): Session | undefined;
  touch(sessionId: string, now?: number): void;

  /**
   * Verify supervisor credentials for ONE privileged action.
   *
   * Returns a one-shot grant. There is no elevated session: see ADR-5.
   */
  stepUp(input: {
    badgeId: string;
    pin: string;
    action: string;
    reason: string;
    operatorId: string;
  }): Promise<{ ok: true; supervisorId: string } | { ok: false; reason: 'REFUSED' }>;
}

export function createIdentityService(
  db: Db,
  audit: AuditLog,
  options: { idleTimeoutMs?: number } = {},
): IdentityService {
  const idleTimeoutMs = options.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;

  const insertOperator = db.prepare<
    [string, string, string, string, string],
    unknown
  >(
    'INSERT INTO operator (operator_id, display_name, role, badge_id, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  const insertCredential = db.prepare<
    [string, string, string, string, string, string],
    unknown
  >(
    'INSERT INTO credential (operator_id, kdf, salt, hash, params, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const byBadge = db.prepare<[string], OperatorRow>(
    'SELECT * FROM operator WHERE badge_id = ?',
  );
  const credentialFor = db.prepare<[string], CredentialRow>(
    'SELECT * FROM credential WHERE operator_id = ?',
  );
  const insertSession = db.prepare<[string, string, string, string], unknown>(
    'INSERT INTO session (session_id, operator_id, started_at, last_active_at) VALUES (?, ?, ?, ?)',
  );
  const endSession = db.prepare<[string, string, string], unknown>(
    'UPDATE session SET ended_at = ?, end_reason = ? WHERE session_id = ?',
  );
  const activeSession = db.prepare<[], SessionRow>(
    'SELECT * FROM session WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
  );
  const operatorById = db.prepare<[string], OperatorRow>(
    'SELECT * FROM operator WHERE operator_id = ?',
  );
  const touchSession = db.prepare<[string, string], unknown>(
    'UPDATE session SET last_active_at = ? WHERE session_id = ?',
  );
  const recordAttempt = db.prepare<[string, string, number], unknown>(
    'INSERT INTO login_attempt (badge_hash, attempted_at, succeeded) VALUES (?, ?, ?)',
  );
  const recentFailures = db.prepare<[string, string], { n: number }>(
    'SELECT COUNT(*) AS n FROM login_attempt WHERE badge_hash = ? AND succeeded = 0 AND attempted_at > ?',
  );

  function toOperator(row: OperatorRow): Operator {
    return {
      operatorId: row.operator_id,
      displayName: row.display_name,
      role: row.role as Role,
      badgeId: row.badge_id,
      enabled: row.enabled === 1,
    };
  }

  function toSession(row: SessionRow, op: OperatorRow): Session {
    return {
      sessionId: row.session_id,
      operatorId: row.operator_id,
      displayName: op.display_name,
      role: op.role as Role,
      startedAt: row.started_at,
      lastActiveAt: row.last_active_at,
    };
  }

  /**
   * Verify a badge and PIN.
   *
   * Always performs a KDF-equivalent amount of work, even for an unknown badge —
   * otherwise response time alone distinguishes a valid badge from an invalid one,
   * and the generic error message protects nothing.
   */
  async function verify(
    badgeId: string,
    pin: string,
  ): Promise<OperatorRow | undefined> {
    const row = byBadge.get(badgeId);
    if (row === undefined || row.enabled !== 1) {
      await wasteTimeLikeVerification();
      return undefined;
    }
    const cred = credentialFor.get(row.operator_id);
    if (cred === undefined) {
      // A badge with no PIN cannot fall back to badge-only. A badge alone is a
      // bearer token and cannot satisfy NFR-12.
      await wasteTimeLikeVerification();
      return undefined;
    }
    const stored: StoredCredential = {
      kdf: 'scrypt',
      salt: cred.salt,
      hash: cred.hash,
      params: JSON.parse(cred.params) as KdfParams,
    };
    return (await verifyPin(pin, stored)) ? row : undefined;
  }

  /**
   * Verify by operator id rather than badge.
   *
   * Same timing discipline as `verify`: an unknown operator id must cost the same
   * as a known one, or the response time identifies valid operators.
   */
  async function verifyByOperatorId(
    operatorId: string,
    pin: string,
  ): Promise<OperatorRow | undefined> {
    const row = operatorById.get(operatorId);
    if (row === undefined || row.enabled !== 1) {
      await wasteTimeLikeVerification();
      return undefined;
    }
    const cred = credentialFor.get(row.operator_id);
    if (cred === undefined) {
      await wasteTimeLikeVerification();
      return undefined;
    }
    const stored: StoredCredential = {
      kdf: 'scrypt',
      salt: cred.salt,
      hash: cred.hash,
      params: JSON.parse(cred.params) as KdfParams,
    };
    return (await verifyPin(pin, stored)) ? row : undefined;
  }

  return {
    async enrol(input) {
      const credential = await hashPin(input.pin, input.kdfParams);
      const now = new Date().toISOString();
      db.transaction(() => {
        insertOperator.run(
          input.operatorId,
          input.displayName,
          input.role,
          input.badgeId,
          now,
        );
        insertCredential.run(
          input.operatorId,
          credential.kdf,
          credential.salt,
          credential.hash,
          JSON.stringify(credential.params),
          now,
        );
      })();
      const row = byBadge.get(input.badgeId);
      if (row === undefined) throw new Error('operator vanished after enrolment');
      return toOperator(row);
    },

    async login(badgeId: string, pin: string, now = Date.now()): Promise<LoginResult> {
      // Rate limiting is keyed on a DIGEST of the badge, not the badge itself: a
      // table of clear badge ids beside the credential table would be a list of
      // valid authentication factors.
      const digest = badgeDigest(badgeId);
      const windowStart = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString();
      const failures = recentFailures.get(digest, windowStart)?.n ?? 0;

      if (failures >= MAX_FAILED_ATTEMPTS) {
        audit.append({
          eventType: 'OPERATOR_LOGIN_FAILED',
          detail: { outcome: 'rate-limited' },
        });
        return { ok: false, reason: 'RATE_LIMITED' };
      }

      const row = await verify(badgeId, pin);
      const attemptedAt = new Date(now).toISOString();

      if (row === undefined) {
        recordAttempt.run(digest, attemptedAt, 0);
        // The audit records that a login failed, never which badge was tried: a
        // badge id is an authentication factor and the trail is exported.
        audit.append({
          eventType: 'OPERATOR_LOGIN_FAILED',
          detail: { outcome: 'refused' },
        });
        return { ok: false, reason: 'REFUSED' };
      }

      recordAttempt.run(digest, attemptedAt, 1);

      // One active session per station. A second login replaces the first, and the
      // handover is audited rather than silent.
      const existing = activeSession.get();
      if (existing !== undefined) {
        endSession.run(attemptedAt, 'replaced-by-new-login', existing.session_id);
      }

      const sessionId = randomUUID();
      insertSession.run(sessionId, row.operator_id, attemptedAt, attemptedAt);
      audit.append({
        eventType: 'OPERATOR_LOGIN',
        actorId: row.operator_id,
        actorRole: row.role,
        detail: { method: 'badge+pin' },
      });

      const created = activeSession.get();
      if (created === undefined) throw new Error('session vanished after creation');
      return { ok: true, session: toSession(created, row) };
    },

    async loginWithOperatorId(
      operatorId: string,
      pin: string,
      scannerAvailable: boolean,
      now = Date.now(),
    ): Promise<LoginResult> {
      // Gated on the scanner ACTUALLY being unavailable. Without this the manual
      // path becomes the convenient default, badges become decorative, and the
      // second factor is lost permanently rather than during an outage.
      if (scannerAvailable) {
        audit.append({
          eventType: 'OPERATOR_LOGIN_FAILED',
          detail: { outcome: 'fallback-refused', reason: 'scanner is available' },
        });
        return { ok: false, reason: 'FALLBACK_NOT_AVAILABLE' };
      }

      const digest = badgeDigest(`manual:${operatorId}`);
      const windowStart = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString();
      const failures = recentFailures.get(digest, windowStart)?.n ?? 0;

      if (failures >= MAX_FAILED_ATTEMPTS_MANUAL) {
        audit.append({
          eventType: 'OPERATOR_LOGIN_FAILED',
          detail: { outcome: 'rate-limited', method: 'manual+pin' },
        });
        return { ok: false, reason: 'RATE_LIMITED' };
      }

      const row = await verifyByOperatorId(operatorId, pin);
      const attemptedAt = new Date(now).toISOString();

      if (row === undefined) {
        recordAttempt.run(digest, attemptedAt, 0);
        audit.append({
          eventType: 'OPERATOR_LOGIN_FAILED',
          detail: { outcome: 'refused', method: 'manual+pin' },
        });
        return { ok: false, reason: 'REFUSED' };
      }

      recordAttempt.run(digest, attemptedAt, 1);

      const existing = activeSession.get();
      if (existing !== undefined) {
        endSession.run(attemptedAt, 'replaced-by-new-login', existing.session_id);
      }

      const sessionId = randomUUID();
      insertSession.run(sessionId, row.operator_id, attemptedAt, attemptedAt);

      // Audited DISTINCTLY. An auditor reviewing a batch must be able to see that
      // this operator authenticated with one factor, not two.
      audit.append({
        eventType: 'OPERATOR_LOGIN',
        actorId: row.operator_id,
        actorRole: row.role,
        detail: {
          method: 'manual+pin',
          degraded: true,
          reason: 'scanner unavailable',
        },
      });

      const created = activeSession.get();
      if (created === undefined) throw new Error('session vanished after creation');
      return { ok: true, session: toSession(created, row) };
    },

    logout(sessionId: string, reason = 'logout'): void {
      const row = activeSession.get();
      endSession.run(new Date().toISOString(), reason, sessionId);
      if (row !== undefined && row.session_id === sessionId) {
        audit.append({
          eventType: 'OPERATOR_LOGOUT',
          actorId: row.operator_id,
          detail: { reason },
        });
      }
    },

    currentSession(now = Date.now()): Session | undefined {
      const row = activeSession.get();
      if (row === undefined) return undefined;

      // An unattended logged-in terminal breaks NFR-12: the next person weighs
      // under someone else's name.
      if (now - Date.parse(row.last_active_at) > idleTimeoutMs) {
        endSession.run(new Date(now).toISOString(), 'idle-timeout', row.session_id);
        audit.append({
          eventType: 'OPERATOR_LOGOUT',
          actorId: row.operator_id,
          detail: { reason: 'idle-timeout' },
        });
        return undefined;
      }

      const op = operatorById.get(row.operator_id);
      return op === undefined ? undefined : toSession(row, op);
    },

    touch(sessionId: string, now = Date.now()): void {
      touchSession.run(new Date(now).toISOString(), sessionId);
    },

    async stepUp(input) {
      const row = await verify(input.badgeId, input.pin);

      if (row === undefined || row.role !== 'supervisor') {
        audit.append({
          eventType: 'SUPERVISOR_STEP_UP_FAILED',
          actorId: input.operatorId,
          detail: { action: input.action },
        });
        return { ok: false, reason: 'REFUSED' };
      }

      // Both identities and the reason. A step-up with no attributable approver is
      // worthless — worse than none, because it creates a compliant-looking record
      // of a non-compliant action.
      audit.append({
        eventType: 'SUPERVISOR_STEP_UP',
        actorId: row.operator_id,
        actorRole: 'supervisor',
        subject: input.action,
        detail: {
          action: input.action,
          reason: input.reason,
          authorisedOperator: input.operatorId,
          selfAuthorised: row.operator_id === input.operatorId,
        },
      });

      // A ONE-SHOT grant. Nothing is persisted, so there is no elevated state for a
      // later action to inherit after the supervisor has walked away.
      return { ok: true, supervisorId: row.operator_id };
    },
  };
}
