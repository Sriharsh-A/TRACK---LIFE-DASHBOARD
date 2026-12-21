import type { SQLiteDatabase } from 'expo-sqlite';
import { inTransaction } from '@/data/sqlite/write';
import type { OutboxItem, OutboxOp, OutboxStore } from './engine';

interface OutboxRow {
  seq: number;
  table_name: string;
  row_id: string;
  op: OutboxOp;
  payload: string;
  attempts: number;
}

function placeholders(n: number) {
  return Array.from({ length: n }, () => '?').join(',');
}

export function createSqliteOutbox(db: SQLiteDatabase): OutboxStore {
  return {
    async due(now, limit) {
      // Stop at the first pending item that is not yet due, so order is never skipped.
      const rows = await db.getAllAsync<OutboxRow & { next_attempt_at: number }>(
        `SELECT seq, table_name, row_id, op, payload, attempts, next_attempt_at
           FROM outbox WHERE status = 'pending' ORDER BY seq ASC LIMIT ?`,
        limit,
      );
      const out: OutboxItem[] = [];
      for (const r of rows) {
        if (r.next_attempt_at > now) break;
        out.push({ seq: r.seq, table: r.table_name, rowId: r.row_id, op: r.op, payload: JSON.parse(r.payload), attempts: r.attempts });
      }
      return out;
    },
    async complete(seqs) {
      if (!seqs.length) return;
      await inTransaction(db, async () => {
        const rows = await db.getAllAsync<{ table_name: string; row_id: string }>(
          `SELECT DISTINCT table_name, row_id FROM outbox WHERE seq IN (${placeholders(seqs.length)})`,
          seqs,
        );
        await db.runAsync(`DELETE FROM outbox WHERE seq IN (${placeholders(seqs.length)})`, seqs);
        // Clear the dirty flag only when no other write for that row is still queued.
        for (const r of rows) {
          await db.runAsync(
            `UPDATE cache_rows SET dirty = 0 WHERE table_name = ? AND id = ?
               AND NOT EXISTS (SELECT 1 FROM outbox WHERE table_name = ? AND row_id = ?)`,
            [r.table_name, r.row_id, r.table_name, r.row_id],
          );
        }
      });
    },
    async retryLater(seqs, error, nextAttemptAt) {
      if (!seqs.length) return;
      await inTransaction(db, () => db.runAsync(
        `UPDATE outbox SET attempts = attempts + 1, last_error = ?, next_attempt_at = ? WHERE seq IN (${placeholders(seqs.length)})`,
        [error, nextAttemptAt, ...seqs],
      ));
    },
    async fail(seqs, error) {
      if (!seqs.length) return;
      await inTransaction(db, () => db.runAsync(
        `UPDATE outbox SET status = 'failed', attempts = attempts + 1, last_error = ? WHERE seq IN (${placeholders(seqs.length)})`,
        [error, ...seqs],
      ));
    },
  };
}

export async function outboxCounts(db: SQLiteDatabase): Promise<{ pending: number; failed: number }> {
  const row = await db.getFirstAsync<{ pending: number; failed: number }>(
    `SELECT COALESCE(SUM(status = 'pending'), 0) AS pending, COALESCE(SUM(status = 'failed'), 0) AS failed FROM outbox`,
  );
  return { pending: row?.pending ?? 0, failed: row?.failed ?? 0 };
}

/** Move failed items back to pending (after you've fixed the cause). */
export async function retryFailed(db: SQLiteDatabase): Promise<void> {
  await inTransaction(db, () => db.runAsync(`UPDATE outbox SET status = 'pending', next_attempt_at = 0 WHERE status = 'failed'`));
}
