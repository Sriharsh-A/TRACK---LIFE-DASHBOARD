import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as device from './device';
import { ANON_KEY, expireStoredToken, factoryReset, fakeFetch, killApp, kv, outbox, prefs, PROJECT_URL, server, SESSION_KEY, setOnline } from './device';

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
const WAIT = { timeout: 8000 };
const settle = () => new Promise((r) => setTimeout(r, 50));

/** Start the app as _layout.tsx does and record every access decision it would render. */
async function launchApp() {
  const { useAuth } = await import('@/stores/authStore');
  const { useLock } = await import('@/stores/lockStore');
  const { useSync } = await import('@/stores/syncStore');
  const { accessFor } = await import('@/stores/access');
  const local = await import('@/data/local');
  const access = () => accessFor(useAuth.getState().status, useLock.getState().locked);
  useLock.getState().hydrate();
  const seen = [access()];
  const unsub = [useAuth.subscribe(() => seen.push(access())), useLock.subscribe(() => seen.push(access()))];
  const started = Date.now();
  const stopAuth = useAuth.getState().init();
  stop = () => {
    stopAuth();
    unsub.forEach((u) => u());
  };
  await vi.waitFor(() => expect(access()).not.toBe('resolving'), WAIT);
  return { auth: useAuth, lock: useLock, sync: useSync, local, access, seen, openedIn: Date.now() - started };
}
type App = Awaited<ReturnType<typeof launchApp>>;
const kill = () => {
  stop();
  killApp();
  vi.resetModules();
};
const signIn = async (app: App) => {
  app.lock.getState().unlock();
  expect(await app.auth.getState().signIn('owner@example.test', 'pw')).toBeNull();
};
/** Signed in earlier, optionally with one unsynced change, then closed until the token expired. */
async function usedBefore({ lockOn = true, unsynced = false } = {}) {
  const app = await launchApp();
  await signIn(app);
  if (!lockOn) app.lock.getState().setEnabled(false);
  setOnline(false);
  const id = unsynced ? await app.local.insertRow('daily_checkins', { checkin_date: '2026-12-21', mood: 4 }) : null;
  kill();
  const deadToken = expireStoredToken();
  server.calls = [];
  return { id, deadToken };
}

beforeEach(() => {
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', PROJECT_URL);
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', ANON_KEY);
  vi.stubGlobal('fetch', fakeFetch);
  factoryReset();
});
afterEach(() => {
  kill();
  vi.useRealTimers();
});

describe('cold start offline', () => {
  it('opens promptly on the lock screen when the access token has expired', async () => {
    await usedBefore();
    const app = await launchApp();
    expect(app.access()).toBe('unlock');
    expect(app.openedIn).toBeLessThan(1000);
    expect(app.seen).not.toContain('app');
  });

  it('stays available after the client gives up refreshing and reports no session', async () => {
    await usedBefore();
    vi.useFakeTimers();
    const app = await launchApp();
    app.lock.getState().unlock();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(server.calls.filter((c) => c === '/auth/v1/token').length).toBeGreaterThan(5);
    expect(app.access()).toBe('app');
    expect(app.seen).not.toContain('sign-in');
    expect(kv.has(SESSION_KEY)).toBe(true);
  });

  it('gives access to local data after fingerprint or PIN', async () => {
    const { id } = await usedBefore({ unsynced: true });
    const app = await launchApp();
    app.lock.getState().unlock();
    expect(app.access()).toBe('app');
    expect(await app.local.readCached('daily_checkins')).toMatchObject([{ id, mood: 4 }]);
    expect(app.auth.getState().verified).toBe(false);
  });

  it('demands fingerprint or PIN for an expired token even when the app lock is off', async () => {
    await usedBefore({ lockOn: false });
    const app = await launchApp();
    expect(app.access()).toBe('unlock');
    expect(app.seen).not.toContain('app');
  });

  it('respects the app lock setting while the token is still valid', async () => {
    let app = await launchApp();
    await signIn(app);
    setOnline(false);
    kill();
    app = await launchApp();
    expect(app.access()).toBe('unlock');
    app.lock.getState().setEnabled(false);
    kill();
    app = await launchApp();
    expect(app.access()).toBe('app');
  });

  it('shows sign-in when nobody has signed in on this phone', async () => {
    setOnline(false);
    const app = await launchApp();
    expect(app.access()).toBe('sign-in');
    app.lock.getState().unlock(); // passing the phone's own lock is not a login
    expect(app.access()).toBe('sign-in');
  });

  it.each(['not json', '{}', JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: 1 })])('does not accept a damaged stored session: %s', async (value) => {
    kv.set(SESSION_KEY, value);
    setOnline(false);
    const app = await launchApp();
    expect(app.access()).toBe('sign-in');
    expect(app.seen).not.toContain('app');
  });
});

describe('explicit sign-out', () => {
  it('cannot be undone by an offline restart, an unlock or a reconnection', async () => {
    await usedBefore();
    let app = await launchApp();
    void app.auth.getState().signOut(); // from the lock screen, while the client is still retrying
    expect(app.access()).toBe('sign-in');
    await vi.waitFor(() => expect(kv.has(SESSION_KEY)).toBe(false));
    kill();
    app = await launchApp();
    app.lock.getState().unlock();
    expect(app.access()).toBe('sign-in');
    setOnline(true);
    await settle();
    expect(app.access()).toBe('sign-in');
    expect(app.seen).not.toContain('app');
  });

  it('wins over a token refresh that completes afterwards', async () => {
    await usedBefore();
    const app = await launchApp();
    const done = app.auth.getState().signOut();
    setOnline(true); // the retry already in flight now reaches the server
    await done;
    await settle();
    expect(app.access()).toBe('sign-in');
    expect(kv.has(SESSION_KEY)).toBe(false);
  }, 15000);
});

describe('expired token and the remote database', () => {
  it('sends nothing until the session is refreshed, then uploads with the new token', async () => {
    const { id, deadToken } = await usedBefore({ unsynced: true });
    const app = await launchApp();
    app.lock.getState().unlock();
    const sync = app.sync.getState().syncNow(); // tries while the token is expired
    await settle();
    expect(server.restTokens).toEqual([]);
    expect(outbox()).toMatchObject([{ row_id: id, status: 'pending' }]);

    setOnline(true);
    await sync;
    await vi.waitFor(() => expect(app.auth.getState().verified).toBe(true), WAIT);
    await app.sync.getState().syncNow();
    await vi.waitFor(() => expect(outbox()).toEqual([]), WAIT);
    expect(server.rows).toEqual([{ id, sid: 'session-1' }]);
    expect(server.restTokens).not.toContain(deadToken);
    expect(server.restTokens).not.toContain(ANON_KEY);
  }, 15000);

  it('keeps the login and the data when the server is broken rather than rejecting', async () => {
    const { id } = await usedBefore({ unsynced: true });
    server.authStatus = 503;
    setOnline(true);
    const app = await launchApp();
    await settle();
    expect(app.access()).toBe('unlock');
    expect(kv.has(SESSION_KEY)).toBe(true);
    expect(outbox()).toMatchObject([{ row_id: id, status: 'pending' }]);
    expect(server.restTokens).toEqual([]);
  });
});

describe('session revoked on the server', () => {
  it('signs out on reconnection with an expired token and keeps unsynced changes', async () => {
    const { id } = await usedBefore({ unsynced: true });
    server.sessions.clear();
    const app = await launchApp();
    app.lock.getState().unlock();
    expect(app.access()).toBe('app');
    setOnline(true);
    await vi.waitFor(() => expect(app.access()).toBe('sign-in'), WAIT);
    expect(app.auth.getState().notice).toContain('ended on the server');
    expect(kv.has(SESSION_KEY)).toBe(false);
    expect(server.restTokens).toEqual([]);
    expect(outbox()).toMatchObject([{ row_id: id, status: 'pending' }]);

    await signIn(app);
    await app.sync.getState().syncNow();
    expect(server.rows).toEqual([{ id, sid: 'session-2' }]);
  }, 15000);

  it('is noticed on reconnection even while the access token is still valid, before any upload', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    expect(app.auth.getState().verified).toBe(false);
    const id = await app.local.insertRow('daily_checkins', { checkin_date: '2026-12-21' });
    server.sessions.clear();
    setOnline(true);
    await app.sync.getState().syncNow();
    await vi.waitFor(() => expect(app.access()).toBe('sign-in'), WAIT);
    expect(server.restTokens).toEqual([]);
    expect(outbox()).toMatchObject([{ row_id: id, status: 'pending' }]);
  });

  it('signs out when the server refuses the token for another reason and a refresh is refused too', async () => {
    const app = await launchApp();
    await signIn(app);
    setOnline(false);
    server.authStatus = 403;
    setOnline(true);
    await vi.waitFor(() => expect(app.access()).toBe('sign-in'), WAIT);
    await vi.waitFor(() => expect(kv.has(SESSION_KEY)).toBe(false), WAIT);
  });
});

describe('app lock after time in the background', () => {
  it('re-locks an expired login even when the app lock is off', async () => {
    const app = await launchApp();
    await signIn(app);
    app.lock.getState().setEnabled(false);
    app.lock.getState().onBackground(0);
    app.lock.getState().onForeground(120_000, false);
    expect(app.access()).toBe('app');
    app.lock.getState().onBackground(0);
    app.lock.getState().onForeground(120_000, true);
    expect(app.access()).toBe('unlock');
    expect(prefs.getItemSync('track.biometric-lock.enabled')).toBe('0');
  });
});
