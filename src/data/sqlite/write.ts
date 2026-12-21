import type { SQLiteDatabase } from 'expo-sqlite';

let queue: Promise<unknown> = Promise.resolve();

/**
 * Every local write goes through here, one at a time, each in its own transaction.
 *
 * Do not use expo-sqlite's withExclusiveTransactionAsync: it opens a second connection,
 * which does not have the encryption key. Sharing one connection means two writers must
 * never overlap, hence the queue. Never call this from inside `task`: it would wait forever.
 */
export function inTransaction<T>(db: SQLiteDatabase, task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await task();
    });
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}
