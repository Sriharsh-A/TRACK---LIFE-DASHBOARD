import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as device from './device';
import { ANON_KEY, factoryReset, fakeFetch, killApp, kv, outbox, PROJECT_URL, server, SESSION_KEY, setOnline } from './device';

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

let stop: () => void = () => undefined;

/** Start a fresh app process on the same phone (storage persists between launches). */
async function launchApp() {
  const { useAuth, flushRevocations } = await import('@/stores/authStore');
  const { useSync } = await import('@/stores/syncStore');
  const local = await import('@/data/local');
  stop = useAuth.getState().init();
  await vi.waitFor(() => expect(useAuth.getState().status).not.toBe('loading'));
  return { auth: useAuth, sync: useSync, local, flushRevocations };
}
async function restartApp() {
  stop();
  killApp();
  vi.resetModules(); // the statically imported device (phone + server) keeps its state
  return launchApp();
}
const settle = () => new Promise((r) => setTimeout(r, 50));
const signIn = async (app: Awaited<ReturnType<typeof launchApp>>) => expect(await app.auth.getState().signIn('owner@example.test', 'pw')).toBeNull();

beforeEach(() => {
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', PROJECT_URL);
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', ANON_KEY);
  vi.stubGlobal('fetch', fakeFetch);
  factoryReset();
});
afterEach(() => {
  stop();
  killApp();
  vi.useRealTimers();
  vi.resetModules();
});

describe('sign-out while online', () => {
  it('clears the phone and revokes the session on the server', async () => {
    const app = await launchApp();
    await signIn(app);
    expect(kv.has(SESSION_KEY)).toBe(true); // guards the storage key: must match the supabase-js default

    expect(await app.auth.getState().signOut()).toBeNull();
    expect(app.auth.getState()).toMatchObject({ status: 'signed-out', session: null });
    await vi.waitFor(() => expect(server.logouts).toEqual([{ scope: 'local', sid: 'session-1' }]));
    expect(server.sessions.size).toBe(0);
    await vi.waitFor(() => expect(kv.size).toBe(0));
  });
});

describe('sign-out while offline', () => {
  it('leaves protected screens immediately and removes the stored session', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    const done = app.auth.getState().signOut();
    expect(app.auth.getState().status).toBe('signed-out'); // synchronous, before any I/O
    expect(await done).toBeNull();
    expect(kv.has(SESSION_KEY)).toBe(false);
    expect([...kv.values()].join()).not.toContain('refresh-session-1'); // no reusable credential remains
  });

  it('stays signed out after the app is killed and reopened, offline and online', async () => {
    let app = await launchApp();
    await signIn(app);
    setOnline(false);
    await app.auth.getState().signOut();
    app = await restartApp();
    expect(app.auth.getState().status).toBe('signed-out');
    setOnline(true);
    await settle();
    expect(app.auth.getState().status).toBe('signed-out');
  });

  it('does not wait for the network when the access token has already expired', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 3600_000 });
    server.calls = [];
    expect(await app.auth.getState().signOut()).toBeNull();
    await settle();
    expect(app.auth.getState().status).toBe('signed-out');
    expect(kv.size).toBe(0); // an expired token cannot be revoked, so it is not kept either
    expect(server.calls).toEqual([]);
  });
});

describe('revoking the server session later', () => {
  it('revokes once when the connection returns', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    await app.auth.getState().signOut();
    await settle();
    expect(server.sessions.has('session-1')).toBe(true);
    setOnline(true);
    await vi.waitFor(() => expect(server.sessions.has('session-1')).toBe(false));
    await vi.waitFor(() => expect(kv.size).toBe(0));
    setOnline(false);
    setOnline(true);
    await settle();
    expect(server.logouts).toHaveLength(1);
  });

  it('drops a token that expired while offline without contacting the server', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    await app.auth.getState().signOut();
    await settle();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 3600_000 });
    server.logouts = [];
    setOnline(true);
    await vi.waitFor(() => expect(kv.size).toBe(0));
    expect(server.logouts).toEqual([]);
  });

  it('revokes after an app restart', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    await app.auth.getState().signOut();
    await settle();
    await restartApp();
    setOnline(true);
    await vi.waitFor(() => expect(server.sessions.size).toBe(0));
  });

  it('never affects a newer login', async () => {
    const app = await launchApp();
    await signIn(app);
    server.logoutStatus = 503; // revocation keeps failing until after the next login
    await app.auth.getState().signOut();
    await settle();
    await signIn(app);
    server.logoutStatus = 204;
    app.flushRevocations();
    await vi.waitFor(() => expect(server.sessions).toEqual(new Set(['session-2'])));
    expect(server.logouts.every((l) => l.scope === 'local' && l.sid === 'session-1')).toBe(true);
    expect(app.auth.getState().status).toBe('signed-in');
    expect(kv.get(SESSION_KEY)).toContain('refresh-session-2');
  });

  it('keeps the new session when signing in straight after tapping sign out', async () => {
    const app = await launchApp();
    await signIn(app);
    const out = app.auth.getState().signOut();
    await signIn(app);
    await out;
    await settle();
    expect(app.auth.getState().status).toBe('signed-in');
    expect(kv.get(SESSION_KEY)).toContain('refresh-session-2');
    expect(server.sessions).toEqual(new Set(['session-2']));
  });
});

describe('unsynced data', () => {
  it('survives offline sign-out and a restart, then uploads after the next sign-in', async () => {
    let app = await launchApp();
    await signIn(app);
    setOnline(false);
    const id = await app.local.insertRow('daily_checkins', { checkin_date: '2026-12-21', mood: 4 });
    await app.auth.getState().signOut();
    expect(outbox()).toMatchObject([{ row_id: id, status: 'pending' }]);

    app = await restartApp();
    setOnline(true);
    await app.sync.getState().syncNow();
    expect(server.rows).toEqual([]); // nothing is uploaded while signed out

    await signIn(app);
    await app.sync.getState().syncNow();
    expect(server.rows).toEqual([{ id, sid: 'session-2' }]);
    expect(outbox()).toEqual([]);
  });

  it('is kept as pending, not failed, when sign-out happens in the middle of a sync', async () => {
    const app = await launchApp();
    await signIn(app);
    await app.local.insertRow('daily_checkins', { checkin_date: '2026-12-20' });
    const second = await app.local.insertRow('body_metrics', { measured_on: '2026-12-20' });
    server.beforeWrite = async () => {
      server.beforeWrite = null;
      await app.auth.getState().signOut();
    };
    await app.sync.getState().syncNow();
    expect(server.rows).toHaveLength(1);
    expect(outbox()).toMatchObject([{ row_id: second, status: 'pending' }]);
  });
});
