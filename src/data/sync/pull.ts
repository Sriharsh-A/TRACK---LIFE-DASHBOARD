/**
 * Download changes from the server (pure TypeScript, unit-testable).
 * Per table it remembers the newest `updated_at` seen and asks only for rows from there on.
 * Rows with unsynced local edits are never overwritten (see cacheServerRows).
 */
export interface ServerRow {
  id: string;
  updated_at: string;
  [column: string]: unknown;
}

export interface PullDeps {
  /** Rows with updated_at >= since, ordered by updated_at then id, including soft-deleted ones. */
  fetchPage(table: string, since: string, offset: number, limit: number): Promise<ServerRow[]>;
  save(table: string, rows: ServerRow[]): Promise<void>;
  getCursor(table: string): Promise<string | null>;
  setCursor(table: string, value: string): Promise<void>;
  /** Stop between pages, e.g. after sign-out. */
  cancelled(): boolean;
}

export const PULL_PAGE = 500;

/** Resolves to true when every table was fully read. */
export async function pullTables(tables: readonly string[], deps: PullDeps): Promise<boolean> {
  for (const table of tables) {
    let since = (await deps.getCursor(table)) ?? '1970-01-01T00:00:00Z';
    let offset = 0;
    for (;;) {
      if (deps.cancelled()) return false;
      const rows = await deps.fetchPage(table, since, offset, PULL_PAGE);
      if (deps.cancelled()) return false;
      await deps.save(table, rows);
      const last = rows[rows.length - 1]?.updated_at;
      if (last && last !== since) {
        since = last;
        // Rows sharing this timestamp may continue on the next page, so re-read from it.
        offset = rows.filter((r) => r.updated_at === last).length;
        await deps.setCursor(table, since);
      } else {
        offset += rows.length;
      }
      if (rows.length < PULL_PAGE) break;
    }
  }
  return true;
}
