import { describe, expect, it } from 'vitest';
import { backoffMs, coalesce, isPermanent, pushOutbox, toUnits, type OutboxItem, type OutboxStore, type Remote, type RemoteError } from './engine';

function memoryStore(initial: OutboxItem[]) {
  const items = initial.map((i) => ({ ...i, status: 'pending' as 'pending' | 'failed', nextAt: 0, error: null as string | null }));
  const store: OutboxStore = {
    async due(now, limit) {
      const out: OutboxItem[] = [];
      for (const i of items.filter((x) => x.status === 'pending').sort((a, b) => a.seq - b.seq)) {
        if (i.nextAt > now || out.length >= limit) break;
        out.push(i);
      }
      return out;
    },
    async complete(seqs) {
      for (const s of seqs) items.splice(items.findIndex((i) => i.seq === s), 1);
    },
    async retryLater(seqs, error, nextAt) {
      for (const i of items) if (seqs.includes(i.seq)) Object.assign(i, { attempts: i.attempts + 1, error, nextAt });
    },
    async fail(seqs, error) {
      for (const i of items) if (seqs.includes(i.seq)) Object.assign(i, { status: 'failed', error });
    },
  };
  return { store, items };
}

function recordingRemote(fail?: (call: { kind: string; table: string }) => RemoteError | null) {
  const calls: { kind: 'upsert' | 'update'; table: string; data: unknown }[] = [];
  const remote: Remote = {
    async upsert(table, rows) {
      calls.push({ kind: 'upsert', table, data: rows });
      return fail?.({ kind: 'upsert', table }) ?? null;
    },
    async update(table, id, patch) {
      calls.push({ kind: 'update', table, data: { id, ...patch } });
      return fail?.({ kind: 'update', table }) ?? null;
    },
  };
  return { remote, calls };
}

const item = (seq: number, table: string, rowId: string, op: 'insert' | 'update', payload: Record<string, unknown>): OutboxItem => ({ seq, table, rowId, op, payload, attempts: 0 });

describe('coalesce', () => {
  it('merges an insert and later edits of the same row into one insert', () => {
    const out = coalesce([item(1, 't', 'a', 'insert', { x: 1, y: 1 }), item(2, 't', 'b', 'insert', { x: 9 }), item(3, 't', 'a', 'update', { y: 2 })]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ rowId: 'a', op: 'insert', payload: { x: 1, y: 2 }, seqs: [1, 3] });
  });

  it('folds a delete (deleted_at patch) into the pending insert', () => {
    const out = coalesce([item(1, 't', 'a', 'insert', { x: 1 }), item(2, 't', 'a', 'update', { deleted_at: 'now' })]);
    expect(out[0]?.payload).toEqual({ x: 1, deleted_at: 'now' });
  });
});

describe('toUnits', () => {
  it('never sends rows with different columns together, so server defaults cannot overwrite saved values', () => {
    const insert = (seq: number, id: string, payload: Record<string, unknown>) => ({ seq, table: 'skills', rowId: id, op: 'insert', payload: { id, ...payload }, attempts: 0 }) as OutboxItem;
    const units = toUnits([insert(1, 'a', { name: 'A', level: 2 }), insert(2, 'b', { level: 1, name: 'B' }), insert(3, 'c', { name: 'C' })]);
    expect(units.map((u) => u.rows.map((r) => r.rowId))).toEqual([['a', 'b'], ['c']]);
  });

  it('batches consecutive inserts per table but keeps table order', () => {
    const units = toUnits([
      item(1, 'workouts', 'w1', 'insert', {}),
      item(2, 'workout_exercises', 'e1', 'insert', {}),
      item(3, 'workout_exercises', 'e2', 'insert', {}),
      item(4, 'workouts', 'w1', 'update', { status: 'done' }),
    ]);
    expect(units.map((u) => [u.table, u.op, u.rows.length])).toEqual([
      ['workouts', 'insert', 1],
      ['workout_exercises', 'insert', 2],
    ]);
    expect(units[0]!.rows[0]!.payload).toEqual({ status: 'done' });
  });
});

describe('pushOutbox', () => {
  it('pushes everything and empties the queue on success', async () => {
    const { store, items } = memoryStore([item(1, 'a', 'r1', 'insert', { v: 1 }), item(2, 'a', 'r2', 'insert', { v: 2 })]);
    const { remote, calls } = recordingRemote();
    const r = await pushOutbox(store, remote, { now: () => 1000 });
    expect(r).toMatchObject({ pushed: 2, deferred: 0, failedPermanently: 0 });
    expect(items).toHaveLength(0);
    expect(calls).toHaveLength(1);
    expect((calls[0]!.data as { id: string }[]).map((x) => x.id)).toEqual(['r1', 'r2']);
  });

  it('on a network error, keeps every item and stops so order is preserved', async () => {
    const { store, items } = memoryStore([item(1, 'parent', 'p', 'insert', {}), item(2, 'child', 'c', 'insert', { parent_id: 'p' })]);
    const { remote, calls } = recordingRemote(() => ({ message: 'Network request failed', status: 0 }));
    const r = await pushOutbox(store, remote, { now: () => 1000, random: () => 0 });
    expect(r.deferred).toBe(2);
    expect(calls).toHaveLength(1); // child never attempted before parent
    expect(items).toHaveLength(2);
    expect(items.every((i) => i.status === 'pending' && i.nextAt === 1000 + 5000)).toBe(true);
  });

  it('parks permanently failing items instead of deleting them, and continues', async () => {
    const { store, items } = memoryStore([item(1, 'bad', 'x', 'insert', {}), item(2, 'good', 'y', 'insert', {})]);
    const { remote } = recordingRemote((c) => (c.table === 'bad' ? { message: 'new row violates row-level security policy', code: '42501', status: 403 } : null));
    const r = await pushOutbox(store, remote, { now: () => 0 });
    expect(r).toMatchObject({ pushed: 1, failedPermanently: 1 });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ seq: 1, status: 'failed' });
  });

  it('does nothing when items are not yet due', async () => {
    const { store } = memoryStore([item(1, 'a', 'r', 'insert', {})]);
    const { remote, calls } = recordingRemote(() => ({ message: 'offline', status: 0 }));
    await pushOutbox(store, remote, { now: () => 0, random: () => 0 });
    await pushOutbox(store, remote, { now: () => 4000, random: () => 0 });
    expect(calls).toHaveLength(1);
  });
});

describe('error classification and backoff', () => {
  it('treats network, auth-expiry and server errors as retryable', () => {
    expect(isPermanent({ message: 'Network request failed', status: 0 })).toBe(false);
    expect(isPermanent({ message: 'JWT expired', code: 'PGRST301', status: 401 })).toBe(false);
    expect(isPermanent({ message: 'Bad gateway', status: 502 })).toBe(false);
    expect(isPermanent({ message: 'Too many', status: 429 })).toBe(false);
  });

  it('retries when signed out, even though the server adds a permission code', () => {
    expect(isPermanent({ message: 'permission denied for table', code: '42501', status: 401 })).toBe(false);
  });

  it('treats constraint, RLS and missing-row errors as permanent', () => {
    expect(isPermanent({ message: 'check', code: '23514', status: 400 })).toBe(true);
    expect(isPermanent({ message: 'rls', code: '42501', status: 403 })).toBe(true);
    expect(isPermanent({ message: 'gone', code: 'TRACK_NO_ROW', status: 200 })).toBe(true);
  });

  it('caps backoff at 30 minutes', () => {
    expect(backoffMs(0, () => 0)).toBe(5000);
    expect(backoffMs(3, () => 0)).toBe(40000);
    expect(backoffMs(50, () => 0)).toBe(30 * 60_000);
  });
});
