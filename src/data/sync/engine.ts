/**
 * Outbox sync engine (pure TypeScript, no Expo imports, so it is unit-testable).
 *
 * Every local write is recorded as an outbox item. The engine pushes items to the
 * server in the order they were written. Guarantees:
 *  - Nothing is dropped: retryable failures are retried forever with capped backoff;
 *    permanent failures are parked as `failed` and shown to you in Settings.
 *  - Order is preserved: the first retryable failure stops the run, so a child row is
 *    never pushed before its parent.
 *  - Idempotent: inserts are upserts on the client-generated UUID, so re-sending an
 *    item the server already applied is harmless.
 */

export type OutboxOp = 'insert' | 'update';

export interface OutboxItem {
  seq: number;
  table: string;
  rowId: string;
  op: OutboxOp;
  payload: Record<string, unknown>;
  attempts: number;
}

export interface OutboxStore {
  /** Pending items whose next attempt time has passed, ordered by seq ascending. */
  due(now: number, limit: number): Promise<OutboxItem[]>;
  complete(seqs: number[]): Promise<void>;
  retryLater(seqs: number[], error: string, nextAttemptAt: number): Promise<void>;
  /** Park permanently failed items. They stay in the outbox for review; never deleted. */
  fail(seqs: number[], error: string): Promise<void>;
}

export interface RemoteError {
  message: string;
  /** Postgres SQLSTATE or PostgREST code, when available. */
  code?: string;
  /** HTTP status, when available. 0 = network failure. */
  status?: number;
}

export interface Remote {
  upsert(table: string, rows: Record<string, unknown>[]): Promise<RemoteError | null>;
  /** Must report an error if no row matched (row missing or not visible). */
  update(table: string, id: string, patch: Record<string, unknown>): Promise<RemoteError | null>;
}

export interface Unit {
  table: string;
  op: OutboxOp;
  seqs: number[];
  rows: { rowId: string; payload: Record<string, unknown>; seqs: number[] }[];
  maxAttempts: number;
}

/**
 * Merge all pending writes for the same row into one write, at the position of the
 * row's first write. insert + update = insert with merged fields; update + update =
 * merged update. Deletes are updates that set deleted_at, so they merge the same way.
 */
export function coalesce(items: OutboxItem[]): { table: string; op: OutboxOp; rowId: string; payload: Record<string, unknown>; seqs: number[]; attempts: number }[] {
  const byRow = new Map<string, { table: string; op: OutboxOp; rowId: string; payload: Record<string, unknown>; seqs: number[]; attempts: number }>();
  const order: string[] = [];
  for (const item of items) {
    const key = `${item.table}:${item.rowId}`;
    const existing = byRow.get(key);
    if (existing) {
      existing.payload = { ...existing.payload, ...item.payload };
      existing.seqs.push(item.seq);
      existing.attempts = Math.max(existing.attempts, item.attempts);
    } else {
      byRow.set(key, { table: item.table, op: item.op, rowId: item.rowId, payload: { ...item.payload }, seqs: [item.seq], attempts: item.attempts });
      order.push(key);
    }
  }
  return order.map((k) => byRow.get(k)!);
}

const columnsOf = (payload: Record<string, unknown>) => Object.keys(payload).sort().join();

/**
 * Group consecutive inserts into the same table into one request; updates go one by one.
 * Only rows with the same columns share a request: the server fills missing columns with
 * their defaults, which would overwrite saved values of a row that already exists.
 */
export function toUnits(items: OutboxItem[]): Unit[] {
  const units: Unit[] = [];
  for (const row of coalesce(items)) {
    const last = units[units.length - 1];
    if (row.op === 'insert' && last && last.op === 'insert' && last.table === row.table && columnsOf(last.rows[0]!.payload) === columnsOf(row.payload)) {
      last.rows.push({ rowId: row.rowId, payload: row.payload, seqs: row.seqs });
      last.seqs.push(...row.seqs);
      last.maxAttempts = Math.max(last.maxAttempts, row.attempts);
    } else {
      units.push({
        table: row.table,
        op: row.op,
        seqs: [...row.seqs],
        rows: [{ rowId: row.rowId, payload: row.payload, seqs: row.seqs }],
        maxAttempts: row.attempts,
      });
    }
  }
  return units;
}

const PERMANENT_SQLSTATE_PREFIXES = ['22', '23', '42']; // data, integrity, syntax/privilege
const PERMANENT_POSTGREST = ['PGRST204', 'PGRST116', 'TRACK_NO_ROW'];

export function isPermanent(err: RemoteError): boolean {
  // 401 = not signed in (any more), e.g. sign-out or token expiry during a sync. The server
  // may add code 42501, but the change itself is fine: keep it queued for the next sign-in.
  if (err.status === 401) return false;
  if (err.code && PERMANENT_POSTGREST.includes(err.code)) return true;
  if (err.code && /^[0-9A-Z]{5}$/.test(err.code) && PERMANENT_SQLSTATE_PREFIXES.some((p) => err.code!.startsWith(p))) return true;
  if (err.status !== undefined && err.status >= 400 && err.status < 500 && ![401, 408, 429].includes(err.status)) return true;
  return false;
}

export const BASE_DELAY_MS = 5_000;
export const MAX_DELAY_MS = 30 * 60_000;

export function backoffMs(attempts: number, random: () => number = Math.random): number {
  const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts));
  return exp + Math.floor(random() * 1000);
}

export interface PushResult {
  pushed: number;
  failedPermanently: number;
  deferred: number;
  lastError: string | null;
}

export async function pushOutbox(
  store: OutboxStore,
  remote: Remote,
  opts: { now: () => number; batchSize?: number; random?: () => number } ,
): Promise<PushResult> {
  const result: PushResult = { pushed: 0, failedPermanently: 0, deferred: 0, lastError: null };
  const items = await store.due(opts.now(), opts.batchSize ?? 200);
  if (items.length === 0) return result;

  const units = toUnits(items);
  for (let i = 0; i < units.length; i++) {
    const unit = units[i]!;
    const error =
      unit.op === 'insert'
        ? await remote.upsert(unit.table, unit.rows.map((r) => ({ ...r.payload, id: r.rowId })))
        : await remote.update(unit.table, unit.rows[0]!.rowId, unit.rows[0]!.payload);

    if (!error) {
      await store.complete(unit.seqs);
      result.pushed += unit.seqs.length;
      continue;
    }

    result.lastError = error.message;
    if (isPermanent(error)) {
      await store.fail(unit.seqs, `${error.code ?? error.status ?? ''} ${error.message}`.trim());
      result.failedPermanently += unit.seqs.length;
      continue;
    }

    // Retryable: defer this unit and everything after it, preserving order.
    const remaining = units.slice(i);
    const seqs = remaining.flatMap((u) => u.seqs);
    const attempts = Math.max(...remaining.map((u) => u.maxAttempts));
    await store.retryLater(seqs, error.message, opts.now() + backoffMs(attempts, opts.random));
    result.deferred += seqs.length;
    break;
  }
  return result;
}
