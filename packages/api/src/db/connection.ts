import Database from 'better-sqlite3';

/**
 * The station's local database — authoritative for WeighingMS-mastered data (DR-01).
 *
 * `data-stack.md`: SQLite via `better-sqlite3`, **no ORM**. The two are one decision.
 * An ORM maps a decimal column to a JavaScript `number` and silently reintroduces
 * floating point at the persistence boundary, defeating NFR-16 after the kernel has
 * gone to considerable trouble to prevent it.
 *
 * Quantities are stored as `TEXT`, never `REAL`. SQLite's `REAL` is IEEE-754.
 */
export type Db = Database.Database;

export interface OpenOptions {
  /** `:memory:` for tests. */
  readonly file: string;
  readonly readonly?: boolean;
}

export function openDatabase(options: OpenOptions): Db {
  const db = new Database(options.file, { readonly: options.readonly ?? false });

  // NFR-05 — durability through power loss. A dyehouse loses power; a confirmed
  // weighing must not be lost with it.
  //
  // WAL for concurrent reads during a write, and synchronous = FULL so a commit
  // reaches disk before it is acknowledged. FULL is slower than NORMAL and that is
  // the point: the alternative is telling an operator "confirmed" and losing it.
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');

  // Referential integrity is enforced by the database, not by hope.
  db.pragma('foreign_keys = ON');

  return db;
}

/** Statements are prepared once and reused; `better-sqlite3` is synchronous. */
export function closeDatabase(db: Db): void {
  db.close();
}
