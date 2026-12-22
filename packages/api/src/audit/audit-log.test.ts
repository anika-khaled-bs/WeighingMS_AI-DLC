import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, openDatabase, type Db } from '../db/connection.js';
import { migrate } from '../db/migrations.js';
import {
  CredentialInAuditError,
  createAuditLog,
  type AuditLog,
} from './audit-log.js';

let db: Db;
let audit: AuditLog;

beforeEach(() => {
  db = openDatabase({ file: ':memory:' });
  migrate(db);
  audit = createAuditLog(db);
});

afterEach(() => {
  closeDatabase(db);
});

describe('append', () => {
  it('records an event with its actor, subject and context', () => {
    const event = audit.append({
      eventType: 'COMPONENT_CONFIRMED',
      actorId: 'OP-1',
      actorRole: 'operator',
      batchId: 'B-24187',
      componentId: 'DYE-4471-Y',
      subject: 'Remazol Yellow RGB',
      detail: { actualQty: '94.2', unit: 'g', zone: 'ok' },
    });

    expect(event).toMatchObject({
      seq: 1,
      eventType: 'COMPONENT_CONFIRMED',
      actorId: 'OP-1',
      batchId: 'B-24187',
      detail: { actualQty: '94.2', zone: 'ok' },
    });
    expect(event.occurredAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('allows a system event with no actor', () => {
    const event = audit.append({ eventType: 'DEVICE_RECOVERED', subject: 'SCALE-3KG' });
    expect(event.actorId).toBeUndefined();
  });

  it('orders by a monotonic sequence independent of wall-clock time', () => {
    // An operator correcting the station clock must not be able to reorder history.
    audit.append({ eventType: 'COMPONENT_STARTED', occurredAt: '2026-12-22T10:00:00Z' });
    audit.append({ eventType: 'COMPONENT_CONFIRMED', occurredAt: '2020-01-01T00:00:00Z' });
    expect(audit.all().map((e) => e.eventType)).toEqual([
      'COMPONENT_STARTED',
      'COMPONENT_CONFIRMED',
    ]);
    expect(audit.all().map((e) => e.seq)).toEqual([1, 2]);
  });

  it('rejects an event type outside the closed enumeration', () => {
    expect(() =>
      // @ts-expect-error — the enumeration is closed at the type level too
      audit.append({ eventType: 'SOMETHING_MADE_UP' }),
    ).toThrow();
  });

  it('retrieves events for one batch', () => {
    audit.append({ eventType: 'BATCH_SELECTED', batchId: 'B-24187' });
    audit.append({ eventType: 'BATCH_SELECTED', batchId: 'B-24190' });
    audit.append({ eventType: 'COMPONENT_CONFIRMED', batchId: 'B-24187' });
    expect(audit.forBatch('B-24187')).toHaveLength(2);
  });
});

describe('append-only — enforced by the database, not by discipline', () => {
  it('refuses an UPDATE', () => {
    audit.append({ eventType: 'COMPONENT_CONFIRMED', batchId: 'B-24187' });
    expect(() =>
      db.prepare("UPDATE audit_event SET event_type = 'COMPONENT_QUIT' WHERE seq = 1").run(),
    ).toThrow(/append-only/);
  });

  it('refuses a DELETE', () => {
    audit.append({ eventType: 'COMPONENT_CONFIRMED', batchId: 'B-24187' });
    expect(() => db.prepare('DELETE FROM audit_event WHERE seq = 1').run()).toThrow(
      /append-only/,
    );
  });

  it('refuses a bulk DELETE of the whole table', () => {
    audit.append({ eventType: 'BATCH_SELECTED', batchId: 'B-24187' });
    expect(() => db.prepare('DELETE FROM audit_event').run()).toThrow(/append-only/);
    expect(audit.count()).toBe(1);
  });

  it('leaves the row unchanged after a refused update', () => {
    audit.append({ eventType: 'COMPONENT_CONFIRMED', batchId: 'B-24187', subject: 'original' });
    try {
      db.prepare("UPDATE audit_event SET subject = 'tampered' WHERE seq = 1").run();
    } catch {
      // expected
    }
    expect(audit.all()[0]?.subject).toBe('original');
  });
});

describe('SECURITY — the trail must never carry credential material', () => {
  it.each([
    'pin',
    'PIN',
    'pinHash',
    'password',
    'passwordHash',
    'salt',
    'sessionToken',
    'token',
    'secret',
    'badgeId',
    'badge_id',
    'authorization',
    'cookie',
    'credentials',
  ])('refuses a detail key named %s', (key) => {
    expect(() =>
      audit.append({
        eventType: 'OPERATOR_LOGIN',
        actorId: 'OP-1',
        detail: { [key]: 'whatever' },
      }),
    ).toThrow(CredentialInAuditError);
  });

  it('refuses a credential nested inside an object', () => {
    // The realistic failure: a caller passes a whole credential object through
    // `detail` without thinking.
    expect(() =>
      audit.append({
        eventType: 'OPERATOR_LOGIN',
        detail: { operator: { id: 'OP-1', pinHash: 'abc123' } },
      }),
    ).toThrow(CredentialInAuditError);
  });

  it('names the offending path so the caller can find it', () => {
    expect(() =>
      audit.append({
        eventType: 'OPERATOR_LOGIN',
        detail: { operator: { credentials: {} } },
      }),
    ).toThrow(/operator\.credentials/);
  });

  it('REJECTS rather than silently dropping', () => {
    // Dropping would be friendlier and worse: the caller would believe the value
    // was recorded, and a reviewer would see an event that appears to carry more
    // than it does.
    try {
      audit.append({ eventType: 'OPERATOR_LOGIN', detail: { pin: '1234' } });
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(CredentialInAuditError);
    }
    expect(audit.count()).toBe(0);
  });

  it('writes nothing resembling a credential into the stored rows', () => {
    audit.append({
      eventType: 'OPERATOR_LOGIN',
      actorId: 'OP-1',
      actorRole: 'operator',
      detail: { method: 'badge+pin', outcome: 'success' },
    });
    // Grep the raw storage, not the parsed object.
    const raw = db
      .prepare<[], { detail: string }>('SELECT detail FROM audit_event')
      .all()
      .map((r) => r.detail)
      .join(' ');
    expect(raw).not.toMatch(/\d{4,}/); // no PIN-shaped digit runs
    expect(raw.toLowerCase()).not.toContain('hash');
  });

  it('permits ordinary non-credential detail', () => {
    expect(() =>
      audit.append({
        eventType: 'TOLERANCE_OVERRIDDEN',
        actorId: 'SUP-2',
        actorRole: 'supervisor',
        batchId: 'B-24187',
        componentId: 'DYE-4471-Y',
        detail: {
          reason: 'Customer accepted shade deviation',
          actualQty: '96.4',
          toleranceMaxQty: '94.5',
          authorisedOperator: 'OP-1',
        },
      }),
    ).not.toThrow();
  });
});

describe('weight samples are not audited', () => {
  it('has no event type for a weight sample', () => {
    // At 10 Hz a single batch would produce ~36,000 events and bury the dozen that
    // matter. The audit unit is a confirmed reading, not a sample.
    const types = db
      .prepare<[], { sql: string }>(
        "SELECT sql FROM sqlite_master WHERE name = 'audit_event'",
      )
      .get();
    expect(types?.sql).not.toMatch(/WEIGHT_SAMPLE|READING_RECEIVED/);
    expect(types?.sql).toContain('COMPONENT_CONFIRMED');
  });
});

describe('durability', () => {
  it('survives a reopen of the database file', () => {
    const file = `/tmp/weighingms-audit-test-${String(Date.now())}.sqlite`;
    const first = openDatabase({ file });
    migrate(first);
    createAuditLog(first).append({
      eventType: 'COMPONENT_CONFIRMED',
      batchId: 'B-24187',
      detail: { actualQty: '94.2' },
    });
    closeDatabase(first);

    const second = openDatabase({ file });
    const reopened = createAuditLog(second);
    expect(reopened.count()).toBe(1);
    expect(reopened.all()[0]).toMatchObject({
      eventType: 'COMPONENT_CONFIRMED',
      detail: { actualQty: '94.2' },
    });
    closeDatabase(second);
  });

  it('is configured for durability through power loss', () => {
    // NFR-05. synchronous = FULL commits to disk before acknowledging; the
    // alternative is telling an operator "confirmed" and losing it to a power cut.
    const journal = db.pragma('journal_mode', { simple: true });
    const sync = db.pragma('synchronous', { simple: true });
    expect(String(journal).toLowerCase()).toBe('memory'); // :memory: db cannot use WAL
    expect(sync).toBe(2); // FULL
  });
});

describe('migrations', () => {
  it('are idempotent', () => {
    const again = migrate(db);
    expect(again.applied).toEqual([]);
  });

  it('record what was applied, in contiguous ascending order', () => {
    // Asserting an exact list makes this fail on every new migration, which
    // teaches people to update it without reading it. The properties that
    // actually matter are that versions are contiguous from 1 and each has a
    // name — a gap would mean a migration silently did not run.
    const rows = db
      .prepare<[], { version: number; name: string }>(
        'SELECT * FROM schema_migration ORDER BY version',
      )
      .all();
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.map((r) => r.version)).toEqual(rows.map((_, i) => i + 1));
    expect(rows.every((r) => r.name.length > 0)).toBe(true);
    expect(rows[0]).toMatchObject({ version: 1, name: 'audit_event' });
  });
});
