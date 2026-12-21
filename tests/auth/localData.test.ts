import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as device from './device';
import { ANON_KEY, factoryReset, fakeFetch, files, killApp, phone, prefs, PROJECT_URL, secure, server, setOnline } from './device';

vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));
vi.mock('@react-native-community/netinfo', () => ({ default: device.netInfo }));
vi.mock('expo-crypto', () => device.expoCrypto);
vi.mock('expo-secure-store', () => device.secureStore);
vi.mock('expo-sqlite/kv-store', () => ({ default: device.prefs }));
vi.mock('expo-sqlite', () => device.expoSqlite);
vi.mock('@/data/encryptedStorage', () => ({
  encryptedStorage: {
    getItem: async (k: string) => device.kv.get(k) ?? null,
    setItem: async (k: string, v: string) => void device.kv.set(k, v),
    removeItem: async (k: string) => void device.kv.delete(k),
  },
}));

const SECURE = 'track-secure.db';
const LEGACY = 'track.db';
const app = async () => ({ db: await import('@/data/sqlite/db'), local: await import('@/data/local') });
const restart = () => {
  killApp();
  vi.resetModules();
  return app();
};
beforeEach(() => {
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', PROJECT_URL);
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', ANON_KEY);
  vi.stubGlobal('fetch', fakeFetch);
  factoryReset();
});
afterEach(() => {
  killApp();
  vi.resetModules();
});

describe('encrypted local database', () => {
  it('encrypts with a random 256-bit key and reopens after a restart', async () => {
    const a = await app();
    await a.local.insertRow('body_metrics', { weight_kg: 80 });
    expect(files.get(SECURE)!.key).toMatch(/^[0-9a-f]{64}$/);
    expect([...secure.values()]).toContain(files.get(SECURE)!.key);
    const b = await restart();
    expect(await b.local.readCached('body_metrics')).toMatchObject([{ weight_kg: 80 }]);
  });

  it('refuses to store anything when the build has no encryption', async () => {
    phone.hasCipher = false;
    const { db, local } = await app();
    await expect(db.getDb()).rejects.toMatchObject({ problem: 'no-encryption' });
    await expect(local.insertRow('body_metrics', { weight_kg: 80 })).rejects.toThrow();
    expect(files.has(SECURE)).toBe(false);
  });

  it('stops when the file turns out to be readable without the key', async () => {
    const open = device.expoSqlite.openDatabaseAsync;
    // SQLCipher reports a version, but a connection without the key can still read the file.
    const spy = vi.spyOn(device.expoSqlite, 'openDatabaseAsync').mockImplementation(async (name, options?: { useNewConnection?: boolean }) => {
      const conn = await open(name);
      return options?.useNewConnection && name === SECURE ? { ...conn, getFirstAsync: async () => ({ n: 3 }) } : conn;
    });
    const { local } = await app();
    await expect(local.insertRow('body_metrics', { weight_kg: 80 })).rejects.toMatchObject({ problem: 'not-encrypted' });
    expect(device.outbox()).toEqual([]);
    spy.mockRestore();
  });

  it('stores nothing with a key that cannot be read back', async () => {
    const spy = vi.spyOn(device.secureStore, 'setItemAsync').mockResolvedValue(undefined);
    await expect((await app()).db.getDb()).rejects.toMatchObject({ problem: 'key-unavailable' });
    expect(files.has(SECURE)).toBe(false);
    spy.mockRestore();
  });

  it('notices a lost key instead of replacing it, and keeps the file', async () => {
    await (await app()).local.insertRow('body_metrics', { weight_kg: 80 });
    secure.clear();
    const b = await restart();
    await expect(b.db.getDb()).rejects.toMatchObject({ problem: 'key-lost' });
    expect(files.has(SECURE)).toBe(true);
    expect(secure.size).toBe(0);
    await b.db.resetLocalDatabase(); // only ever after the user confirms
    expect(await b.local.readCached('body_metrics')).toEqual([]);
  });

  it('recovers when secure storage was only temporarily unavailable', async () => {
    await (await app()).local.insertRow('body_metrics', { weight_kg: 80 });
    phone.secureStoreFails = true;
    const b = await restart();
    await expect(b.db.getDb()).rejects.toMatchObject({ problem: 'key-unavailable' });
    phone.secureStoreFails = false;
    expect(await b.local.readCached('body_metrics')).toHaveLength(1);
  });
});

describe('moving Phase 1 data into the encrypted database', () => {
  const legacy = async () => {
    const old = await device.expoSqlite.openDatabaseAsync(LEGACY);
    await old.execAsync(`
      CREATE TABLE outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, table_name TEXT NOT NULL, row_id TEXT NOT NULL, op TEXT NOT NULL, payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at INTEGER NOT NULL);
      CREATE TABLE cache_rows (table_name TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT, dirty INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (table_name, id));
      CREATE TABLE sync_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      INSERT INTO outbox (table_name, row_id, op, payload, created_at) VALUES ('daily_checkins', 'unsynced', 'insert', '{"id":"unsynced"}', 1);
      INSERT INTO cache_rows VALUES ('daily_checkins', 'unsynced', '{"id":"unsynced","mood":4}', NULL, 1);
      PRAGMA user_version = 1;`);
  };

  it('keeps unsynced changes and deletes the plain-text file', async () => {
    await legacy();
    const a = await app();
    expect(await a.local.readCached('daily_checkins')).toMatchObject([{ id: 'unsynced', mood: 4 }]);
    expect(device.outbox()).toMatchObject([{ row_id: 'unsynced' }]);
    expect(files.has(LEGACY)).toBe(false);
    const b = await restart();
    expect(await b.local.readCached('daily_checkins')).toHaveLength(1);
    expect(files.has(LEGACY)).toBe(false);
  });

  it('does not copy twice when the app dies before the old file is deleted', async () => {
    await legacy();
    const spy = vi.spyOn(device.expoSqlite, 'deleteDatabaseAsync').mockRejectedValueOnce(new Error('killed'));
    await expect((await app()).db.getDb()).rejects.toThrow('killed');
    spy.mockRestore();
    await (await restart()).db.getDb();
    expect(device.outbox()).toHaveLength(1);
    expect(files.has(LEGACY)).toBe(false);
  });
});

describe('local writes', () => {
  it('saves related changes together or not at all', async () => {
    const { local } = await app();
    const bad = { toJSON: () => { throw new Error('cannot save'); } };
    await expect(local.writeChanges([
      { table: 'workouts', id: 'w', op: 'insert', values: { title: 'A' } },
      { table: 'workout_exercises', id: 'e', op: 'insert', values: { bad } },
    ])).rejects.toThrow('cannot save');
    expect(await local.readCached('workouts')).toEqual([]);
    expect(device.outbox()).toEqual([]);
  });

  it('survives many writers at once', async () => {
    const { local } = await app();
    await Promise.all(Array.from({ length: 30 }, (_, i) => local.insertRow('workout_sets', { set_number: i })));
    expect(await local.readCached('workout_sets')).toHaveLength(30);
    expect(device.outbox()).toHaveLength(30);
  });
});

describe('downloading', () => {
  const signedIn = async () => {
    const { useAuth } = await import('@/stores/authStore');
    const { useSync } = await import('@/stores/syncStore');
    useAuth.getState().init();
    await vi.waitFor(() => expect(useAuth.getState().status).not.toBe('loading'));
    expect(await useAuth.getState().signIn('owner@example.test', 'pw')).toBeNull();
    return { useSync, local: await import('@/data/local') };
  };

  it('restores server data on a new phone, over several pages', async () => {
    server.tables.workout_sets = Array.from({ length: 1201 }, (_, i) => ({ id: `s${String(i).padStart(4, '0')}`, updated_at: '2026-12-01T00:00:00Z' }));
    const { useSync, local } = await signedIn();
    await useSync.getState().syncNow();
    expect(await local.readCached('workout_sets')).toHaveLength(1201);
    expect(useSync.getState().hydrated).toBe(true);
  });

  it('never overwrites an unsynced edit and hides rows deleted elsewhere', async () => {
    const { useSync, local } = await signedIn();
    await useSync.getState().syncNow();
    setOnline(false);
    await local.insertRow('body_metrics', { id: 'mine', weight_kg: 80 });
    await local.cacheServerRows('body_metrics', [{ id: 'mine', updated_at: 'z', weight_kg: 99 }, { id: 'gone', updated_at: 'z', deleted_at: 'z' }]);
    expect(await local.readCached('body_metrics')).toMatchObject([{ id: 'mine', weight_kg: 80 }]);
    expect(useSync.getState().lastError).toBeNull();
  });

  it('does not claim to be restored when a download fails', async () => {
    const { useSync } = await signedIn();
    server.tables = null as never; // the server answers with an error
    await useSync.getState().syncNow();
    expect(useSync.getState().hydrated).toBe(false);
  });
});

describe('privacy cover', () => {
  it('covers the screen in the background and lifts only after the lock decision', async () => {
    const { useLock, RELOCK_AFTER_MS } = await import('@/stores/lockStore');
    prefs.setItemSync('track.biometric-lock.enabled', '1');
    useLock.getState().hydrate();
    useLock.getState().unlock();
    const exposed: boolean[] = [];
    useLock.subscribe((s) => exposed.push(!s.covered && !s.locked));
    useLock.getState().onBackground(0);
    useLock.getState().onForeground(RELOCK_AFTER_MS);
    expect(useLock.getState()).toMatchObject({ covered: false, locked: true });
    expect(exposed).not.toContain(true);
  });
});
