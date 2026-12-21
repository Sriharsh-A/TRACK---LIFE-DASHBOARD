import * as SQLite from 'expo-sqlite';
import { forgetDbKey, loadDbKey, LocalDatabaseError, markDbCreated } from './dbKey';
import { inTransaction } from './write';

/**
 * Local SQLite database (encrypted with SQLCipher): offline cache + outbox. Migrations are append-only;
 * never edit an entry after it has shipped, add a new one.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    row_id TEXT NOT NULL,
    op TEXT NOT NULL CHECK (op IN ('insert','update')),
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX outbox_due ON outbox (status, next_attempt_at, seq);

  -- Generic mirror of server rows, keyed by table and id. JSON keeps the cache
  -- schema stable while the server schema evolves; queries use json_extract.
  CREATE TABLE cache_rows (
    table_name TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT,
    dirty INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (table_name, id)
  );

  CREATE TABLE sync_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
];

const DB_NAME = 'track-secure.db';
/** Phase 1 database, unencrypted. Its rows are moved into the encrypted one, then it is deleted. */
const LEGACY_NAME = 'track.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let cipherVersion: string | null = null;

/** SQLCipher version in use, once the database is open and proven to be encrypted. */
export const getCipherVersion = () => cipherVersion;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = open().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

async function open(): Promise<SQLite.SQLiteDatabase> {
  const key = await loadDbKey();
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  try {
    // Without SQLCipher in the app, `PRAGMA key` is silently ignored and data would be stored
    // in plain text. Refuse to continue instead.
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!cipher?.cipher_version) throw new LocalDatabaseError('no-encryption');
    await db.execAsync(`PRAGMA key = "x'${key}'"`);
    try {
      await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master');
    } catch {
      throw new LocalDatabaseError('unreadable');
    }
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    await migrate(db);
    markDbCreated();
    await assertEncrypted();
    await importLegacy(db);
    cipherVersion = cipher.cipher_version;
    return db;
  } catch (e) {
    await db.closeAsync().catch(() => undefined);
    throw e;
  }
}

/** Prove it: the same file must not be readable without the key. */
async function assertEncrypted(): Promise<void> {
  const probe = await SQLite.openDatabaseAsync(DB_NAME, { useNewConnection: true });
  let readable = true;
  try {
    await probe.getFirstAsync('SELECT count(*) AS n FROM sqlite_master');
  } catch {
    readable = false;
  } finally {
    await probe.closeAsync().catch(() => undefined);
  }
  if (readable) throw new LocalDatabaseError('not-encrypted');
}

/** Move Phase 1 rows across. Safe to interrupt: the old file is deleted only after the copy commits. */
async function importLegacy(db: SQLite.SQLiteDatabase): Promise<void> {
  const state = await db.getFirstAsync<{ value: string }>(`SELECT value FROM sync_meta WHERE key = 'legacy'`);
  if (state?.value === 'removed') return;
  const old = await SQLite.openDatabaseAsync(LEGACY_NAME, { useNewConnection: true });
  try {
    if (!state) {
      const version = await old.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      const read = async (sql: string) => (version?.user_version ? old.getAllAsync<Record<string, SQLite.SQLiteBindValue>>(sql) : []);
      const outbox = await read('SELECT * FROM outbox ORDER BY seq');
      const cache = await read('SELECT * FROM cache_rows');
      await inTransaction(db, async () => {
        for (const [table, rows] of [['outbox', outbox], ['cache_rows', cache]] as const) {
          for (const row of rows) {
            const cols = Object.keys(row);
            await db.runAsync(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, Object.values(row));
          }
        }
        await db.runAsync(`INSERT INTO sync_meta (key, value) VALUES ('legacy', 'copied')`);
      });
    }
  } finally {
    await old.closeAsync().catch(() => undefined);
  }
  await SQLite.deleteDatabaseAsync(LEGACY_NAME);
  await inTransaction(db, () => db.runAsync(`UPDATE sync_meta SET value = 'removed' WHERE key = 'legacy'`));
}

/** Last resort when the key is gone: start an empty encrypted database and download again. */
export async function resetLocalDatabase(): Promise<void> {
  const open = await dbPromise?.catch(() => null);
  await open?.closeAsync().catch(() => undefined);
  dbPromise = null;
  await SQLite.deleteDatabaseAsync(DB_NAME).catch(() => undefined);
  await forgetDbKey();
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version]!;
    await inTransaction(db, async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    version++;
  }
}
