import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/**
 * A simulated phone + server for auth tests. Only the native modules and the network
 * are faked; the auth store, Supabase client, sync engine and SQL are the real ones.
 */
export const PROJECT_URL = 'https://testproject.supabase.co';
export const ANON_KEY = 'anon-key';
export const SESSION_KEY = 'sb-testproject-auth-token';

// --------------------------------------------------------------- phone
/** Encrypted key-value storage. Survives app restarts. */
export const kv = new Map<string, string>();

/** expo-sqlite/kv-store, used for preferences such as the app lock switch. */
const prefStore = new Map<string, string>();
export const prefs = {
  getItemSync: (k: string) => prefStore.get(k) ?? null,
  setItemSync: (k: string, v: string) => void prefStore.set(k, v),
  removeItemSync: (k: string) => void prefStore.delete(k),
};

type NetState = { isConnected: boolean; isInternetReachable: boolean };
const netListeners = new Set<(s: NetState) => void>();
let online = true;
export const netInfo = {
  addEventListener(listener: (s: NetState) => void) {
    netListeners.add(listener);
    listener({ isConnected: online, isInternetReachable: online });
    return () => netListeners.delete(listener);
  },
};
export function setOnline(value: boolean) {
  online = value;
  for (const l of [...netListeners]) l({ isConnected: value, isInternetReachable: value });
}

const flat = (p: unknown[]) => (Array.isArray(p[0]) ? p[0] : p) as SQLInputValue[];
interface DbFile {
  sql: DatabaseSync;
  /** Key the file was encrypted with; null = plain text. */
  key: string | null;
}
/** Database files on the phone. They survive app restarts. */
export const files = new Map<string, DbFile>();
export const phone = { hasCipher: true, secureStoreFails: false };

/** One connection. Behaves like SQLCipher: the wrong or no key makes an encrypted file unreadable. */
function connect(name: string) {
  let key: string | null = null;
  let closed = false;
  const file = () => {
    if (closed) throw new Error('database is closed');
    let f = files.get(name);
    if (!f) files.set(name, (f = { sql: new DatabaseSync(':memory:'), key }));
    if (f.key !== key) throw new Error('file is not a database');
    return f.sql;
  };
  const conn = {
    execAsync: async (sql: string) => {
      const setKey = /^PRAGMA key = "x'([0-9a-f]+)'"$/.exec(sql);
      if (setKey) {
        if (phone.hasCipher) key = setKey[1]!;
        return;
      }
      file().exec(sql);
    },
    runAsync: async (sql: string, ...p: unknown[]) => file().prepare(sql).run(...flat(p)),
    getAllAsync: async (sql: string, ...p: unknown[]) => file().prepare(sql).all(...flat(p)),
    getFirstAsync: async (sql: string, ...p: unknown[]) => {
      if (sql === 'PRAGMA cipher_version') return phone.hasCipher ? { cipher_version: '4.17.0' } : null;
      return file().prepare(sql).get(...flat(p)) ?? null;
    },
    async withTransactionAsync(fn: () => Promise<void>) {
      file().exec('BEGIN');
      try {
        await fn();
        file().exec('COMMIT');
      } catch (e) {
        file().exec('ROLLBACK');
        throw e;
      }
    },
    closeAsync: async () => void (closed = true),
  };
  return conn;
}
/** The subset of expo-sqlite the app uses, backed by Node's SQLite. */
export const expoSqlite = {
  openDatabaseAsync: async (name: string, _options?: { useNewConnection?: boolean }) => connect(name),
  deleteDatabaseAsync: async (name: string) => void files.delete(name),
};
/** Hardware-backed key storage. */
export const secure = new Map<string, string>();
const guard = () => {
  if (phone.secureStoreFails) throw new Error('keystore error');
};
export const secureStore = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (k: string) => (guard(), secure.get(k) ?? null),
  setItemAsync: async (k: string, v: string) => (guard(), void secure.set(k, v)),
  deleteItemAsync: async (k: string) => void secure.delete(k),
};
export const expoCrypto = {
  randomUUID: () => crypto.randomUUID(),
  getRandomBytesAsync: async (n: number) => crypto.getRandomValues(new Uint8Array(n)),
};
export const outbox = () => files.get('track-secure.db')?.sql.prepare('SELECT row_id, status, last_error FROM outbox ORDER BY seq').all() ?? [];

// --------------------------------------------------------------- server
export const server = {
  /** Live session ids. */
  sessions: new Set<string>(),
  logouts: [] as { scope: string | null; sid: string }[],
  rows: [] as { id: string; sid: string }[],
  calls: [] as string[],
  tokenLifetime: 3600,
  logoutStatus: 204,
  /** Status for GET /user and token refresh; 200 = behave normally. */
  authStatus: 200,
  /** Rows the server returns for downloads, by table. */
  tables: {} as Record<string, { id: string; updated_at: string; [k: string]: unknown }[]>,
  /** Bearer token of every database request. */
  restTokens: [] as string[],
  /** Runs before each REST write, to interleave events with a sync in progress. */
  beforeWrite: null as null | (() => Promise<void>),
};
let nextSession = 1;

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
const sidOf = (jwt: string) => (JSON.parse(Buffer.from(jwt.split('.')[1]!, 'base64url').toString()) as { sid: string }).sid;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const bearer = (new Headers(init?.headers).get('authorization') ?? '').replace('Bearer ', '');
  server.calls.push(url.pathname);
  if (!online) throw new TypeError('Network request failed');

  if (url.pathname === '/auth/v1/token') {
    let sid = `session-${nextSession}`;
    if (url.searchParams.get('grant_type') === 'refresh_token') {
      if (server.authStatus !== 200) return json({ message: 'server error' }, server.authStatus);
      sid = (JSON.parse(String(init?.body)) as { refresh_token: string }).refresh_token.replace('refresh-', '');
      if (!server.sessions.has(sid)) return json({ error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, 400);
    } else {
      nextSession++;
      server.sessions.add(sid);
    }
    const exp = Math.floor(Date.now() / 1000) + server.tokenLifetime;
    return json({
      access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'user-1', sid, exp, jti: crypto.randomUUID() })}.c2ln`,
      refresh_token: `refresh-${sid}`,
      token_type: 'bearer',
      expires_in: server.tokenLifetime,
      expires_at: exp,
      user: { id: 'user-1', email: 'owner@example.test', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
    });
  }
  if (url.pathname === '/auth/v1/user') {
    if (server.authStatus !== 200) return json({ message: 'server error' }, server.authStatus);
    if (!server.sessions.has(sidOf(bearer))) return json({ error_code: 'session_not_found', msg: 'Session not found' }, 403);
    return json({ id: 'user-1', email: 'owner@example.test' });
  }
  if (url.pathname === '/auth/v1/logout') {
    const scope = url.searchParams.get('scope');
    const sid = sidOf(bearer);
    server.logouts.push({ scope, sid });
    if (server.logoutStatus >= 400) return json({ message: 'server error' }, server.logoutStatus);
    if (scope === 'local') server.sessions.delete(sid);
    else server.sessions.clear();
    return new Response(null, { status: 204 });
  }
  if (url.pathname.startsWith('/rest/v1/')) {
    server.restTokens.push(bearer);
    await server.beforeWrite?.();
    // PostgREST: the anon role has no privileges on any table.
    if (bearer === ANON_KEY) return json({ code: '42501', message: 'permission denied for table' }, 401);
    if ((init?.method ?? 'GET') === 'GET') {
      const since = url.searchParams.get('updated_at')!.replace('gte.', '');
      const from = Number(url.searchParams.get('offset') ?? 0);
      const rows = (server.tables[url.pathname.split('/').pop()!] ?? []).filter((r) => r.updated_at >= since);
      return json(rows.slice(from, from + Number(url.searchParams.get('limit') ?? 1000)));
    }
    for (const r of JSON.parse(String(init?.body)) as { id: string }[]) server.rows.push({ id: r.id, sid: sidOf(bearer) });
    return new Response(null, { status: 201 });
  }
  return json({ message: 'not found' }, 404);
};

export function factoryReset() {
  kv.clear();
  prefStore.clear();
  netListeners.clear();
  online = true;
  nextSession = 1;
  files.clear();
  secure.clear();
  Object.assign(phone, { hasCipher: true, secureStoreFails: false });
  Object.assign(server, { sessions: new Set(), logouts: [], rows: [], calls: [], tokenLifetime: 3600, logoutStatus: 204, authStatus: 200, restTokens: [], tables: {}, beforeWrite: null });
}

/** As if the phone had been away for longer than the access token lives. Returns the dead token. */
export function expireStoredToken(): string {
  const session = JSON.parse(kv.get(SESSION_KEY)!) as { access_token: string; expires_at: number };
  session.expires_at = Math.floor(Date.now() / 1000) - 60;
  kv.set(SESSION_KEY, JSON.stringify(session));
  return session.access_token;
}

const timers = new Set<ReturnType<typeof setTimeout>>();
const track = <A extends unknown[]>(start: (...a: A) => ReturnType<typeof setTimeout>) => (...a: A) => {
  const timer = start(...a);
  timers.add(timer);
  return timer;
};
globalThis.setTimeout = track(globalThis.setTimeout as never) as never;
globalThis.setInterval = track(globalThis.setInterval as never) as never;

/** The app process dies: listeners, retries and scheduled work go; storage stays. */
export function killApp() {
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
  netListeners.clear();
}
