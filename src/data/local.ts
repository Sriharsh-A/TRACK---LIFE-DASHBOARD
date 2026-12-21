import { randomUUID } from 'expo-crypto';
import { getDb } from './sqlite/db';
import { inTransaction } from './sqlite/write';
import { requestSync } from '@/stores/syncStore';

/**
 * Offline-first write API used by every feature repository.
 * Each write updates the local cache and enqueues an outbox item in ONE SQLite
 * transaction, so a write is either fully recorded locally or not at all.
 */

type Row = Record<string, unknown>;

export interface Change {
  table: string;
  id: string;
  /** 'insert' creates the row, or overwrites the given fields if the id already exists. */
  op: 'insert' | 'update';
  values: Row;
}

export function newId(): string {
  return randomUUID();
}

const listeners = new Set<(tables: string[]) => void>();
/** Called after local data changed, whether you edited it or it was downloaded. */
export function onLocalChange(listener: (tables: string[]) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const announce = (tables: Iterable<string>) => {
  const list = [...new Set(tables)];
  if (list.length) listeners.forEach((l) => l(list));
};

/** Record several related changes together: all of them or none. */
export async function writeChanges(changes: Change[]): Promise<void> {
  if (!changes.length) return;
  const db = await getDb();
  const now = new Date().toISOString();
  await inTransaction(db, async () => {
    for (const { table, id, op, values } of changes) {
      const existing = await db.getFirstAsync<{ data: string }>(`SELECT data FROM cache_rows WHERE table_name = ? AND id = ?`, [table, id]);
      const old: Row = existing ? JSON.parse(existing.data) : { id };
      const payload: Row = { ...values, updated_at: now };
      if (op === 'insert') Object.assign(payload, { id, created_at: values.created_at ?? old.created_at ?? now });
      await db.runAsync(
        `INSERT INTO cache_rows (table_name, id, data, updated_at, dirty) VALUES (?, ?, ?, ?, 1)
         ON CONFLICT (table_name, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, dirty = 1`,
        [table, id, JSON.stringify({ ...old, ...payload }), now],
      );
      await db.runAsync(`INSERT INTO outbox (table_name, row_id, op, payload, created_at) VALUES (?, ?, ?, ?, ?)`, [table, id, op, JSON.stringify(payload), Date.now()]);
    }
  });
  announce(changes.map((c) => c.table));
  requestSync();
}

export async function insertRow<T extends Row>(table: string, row: T & { id?: string }): Promise<string> {
  const { id = newId(), ...values } = row;
  await writeChanges([{ table, id, op: 'insert', values }]);
  return id;
}

export function updateRow(table: string, id: string, patch: Row): Promise<void> {
  return writeChanges([{ table, id, op: 'update', values: patch }]);
}

/** Soft delete: the row is hidden everywhere but recoverable on the server. */
export function deleteRow(table: string, id: string): Promise<void> {
  return updateRow(table, id, { deleted_at: new Date().toISOString() });
}

/** Replace cached copies with fresh server rows, never overwriting rows that have unsynced local edits. */
export async function cacheServerRows(table: string, rows: (Row & { id: string; updated_at?: string })[]): Promise<void> {
  if (!rows.length) return;
  const db = await getDb();
  await inTransaction(db, async () => {
    for (const r of rows) {
      await db.runAsync(
        `INSERT INTO cache_rows (table_name, id, data, updated_at, dirty) VALUES (?, ?, ?, ?, 0)
         ON CONFLICT (table_name, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
         WHERE cache_rows.dirty = 0`,
        [table, r.id, JSON.stringify(r), r.updated_at ?? null],
      );
    }
  });
  announce([table]);
}

export async function readCached<T>(table: string): Promise<T[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ data: string }>(
    `SELECT data FROM cache_rows WHERE table_name = ? AND json_extract(data, '$.deleted_at') IS NULL`,
    [table],
  );
  return rows.map((r) => JSON.parse(r.data) as T);
}

export async function readMeta(key: string): Promise<string | null> {
  const row = await (await getDb()).getFirstAsync<{ value: string }>(`SELECT value FROM sync_meta WHERE key = ?`, [key]);
  return row?.value ?? null;
}

export async function writeMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await inTransaction(db, () =>
    db.runAsync(`INSERT INTO sync_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`, [key, value]),
  );
}
