import { create } from 'zustand';
import NetInfo from '@react-native-community/netinfo';
import { isAuthApiError, type Session } from '@supabase/supabase-js';
import { getConfigProblem } from '@/config/env';
import { createRevocationQueue } from '@/data/auth/revocations';
import { encryptedStorage } from '@/data/encryptedStorage';
import { sessionStorageKey, supabase } from '@/data/supabase';
import { useLock } from './lockStore';

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'misconfigured';

interface AuthState {
  status: AuthStatus;
  /** May hold an expired access token while offline. Then it only identifies the owner. */
  session: Session | null;
  /** The server has accepted this session since the last (re)connection. Required for sync. */
  verified: boolean;
  /** Why you were signed out, when you did not ask for it. */
  notice: string | null;
  configProblem: string | null;
  init: () => () => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  /** Confirm the session with the server, refreshing it if needed. False means: no remote access. */
  verify: () => Promise<boolean>;
  /** Signs out of this phone without needing a network. Resolves to a problem, or null. */
  signOut: () => Promise<string | null>;
}

const SESSION_ENDED = 'Your session was ended on the server, so you were signed out. Changes not uploaded yet are still saved on this phone.';

export function isSessionFresh(session: Session | null): boolean {
  return !!session?.expires_at && session.expires_at * 1000 > Date.now();
}

/** Read the saved session without the network. The auth client would try to refresh it first. */
async function readStoredSession(): Promise<Session | null> {
  try {
    const raw = await encryptedStorage.getItem(sessionStorageKey());
    const s = raw ? (JSON.parse(raw) as Partial<Session> | null) : null;
    return s?.access_token && s.refresh_token && s.expires_at && s.user?.id ? (s as Session) : null;
  } catch {
    return null;
  }
}

/** Map Supabase auth errors to messages that tell you what to actually do. */
function describeAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email or password is incorrect.';
  if (m.includes('email not confirmed')) return 'This account is not confirmed. Confirm it in the Supabase dashboard (Authentication → Users).';
  if (m.includes('network') || m.includes('fetch')) return 'Could not reach the server. Check your connection and try again.';
  if (m.includes('rate limit')) return 'Too many attempts. Wait a minute and try again.';
  return message;
}

const revocations = createRevocationQueue(encryptedStorage, async (accessToken) => {
  // Takes an explicit token: it neither reads nor changes the session signed in on this phone.
  const { error } = await supabase().auth.admin.signOut(accessToken, 'local');
  if (!error) return 'done';
  // The session or token is already gone on the server, so there is nothing left to revoke.
  return [401, 403, 404].includes(error.status ?? 0) ? 'done' : 'retry';
});

/** Best effort. A failed attempt stays queued for the next reconnect, app start or foreground. */
export function flushRevocations(): void {
  if (getConfigProblem()) return;
  void revocations.flush().catch(() => undefined);
}

let signOutInProgress: Promise<string | null> | null = null;
let verifying: Promise<boolean> | null = null;

async function endLocalSession(ended: Session | null): Promise<string | null> {
  try {
    // Delete the stored session first. This is what makes sign-out permanent, even if the
    // app is killed on the next line. It also leaves the auth client nothing to refresh.
    await encryptedStorage.removeItem(sessionStorageKey());
  } catch {
    return 'The saved session could not be cleared from this phone. Restart TRACK; if you are still signed in, sign out again.';
  }
  if (ended) {
    try {
      // Queued before the client call below, which can wait for a refresh that is still retrying.
      await revocations.add({ accessToken: ended.access_token, expiresAt: ended.expires_at ?? 0 });
      flushRevocations();
    } catch {
      // This phone is signed out either way; only the server-side clean-up is skipped.
    }
  }
  // Clears the client's internal state and discards any refresh still in flight.
  await supabase().auth.signOut({ scope: 'local' }).catch(() => undefined);
  return null;
}

const rejected = (error: unknown) => isAuthApiError(error) && [400, 401, 403].includes(error.status);

/** Ask the server whether the session still exists. Network trouble never ends the session. */
async function checkWithServer(): Promise<boolean> {
  const checked = useAuth.getState().session;
  const { auth } = supabase();
  // Refreshes an expired token first. If the session was revoked, the client deletes it and
  // reports SIGNED_OUT, which init() handles.
  const { error } = await auth.getUser();
  let ok = !error;
  if (rejected(error)) {
    // The token was refused (deleted user, wrong phone clock…). A refresh gives the final answer.
    const refreshed = await auth.refreshSession();
    ok = !refreshed.error;
    if (rejected(refreshed.error) && useAuth.getState().session?.access_token === checked?.access_token) {
      useAuth.setState({ session: null, status: 'signed-out', verified: false, notice: SESSION_ENDED });
      await endLocalSession(null);
    }
  }
  const { status, session } = useAuth.getState();
  if (!ok || status !== 'signed-in' || !isSessionFresh(session)) return false;
  useAuth.setState({ verified: true });
  return true;
}

export const useAuth = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  verified: false,
  notice: null,
  configProblem: null,

  init: () => {
    const problem = getConfigProblem();
    if (problem) {
      set({ status: 'misconfigured', configProblem: problem });
      return () => undefined;
    }
    const apply = (session: Session | null) => {
      // A token refresh finishing during sign-out must not bring protected screens back.
      if (signOutInProgress && session) return;
      if (session) return set({ session, status: 'signed-in', notice: null });
      const unexpected = get().status === 'signed-in' || (get().status === 'loading' && hadSession);
      set({ session: null, status: 'signed-out', verified: false, notice: unexpected ? SESSION_ENDED : get().notice });
    };
    let stopped = false;
    let hadSession = false;
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      // Offline with an expired token the client reports "no session" although one is stored.
      // Only SIGNED_OUT means it is really gone; the stored copy decides the initial state.
      if (!session && event !== 'SIGNED_OUT') return;
      apply(session);
      if (event === 'TOKEN_REFRESHED' && get().status === 'signed-in') set({ verified: true });
    });
    // Decide what to show from local data only, so opening never waits for the network.
    void readStoredSession().then((stored) => {
      hadSession = !!stored;
      if (stopped || get().status !== 'loading') return;
      // An expired token proves nothing, so the owner must pass fingerprint/PIN even if the
      // app lock is off. Lock before signing in, so no protected frame is ever rendered.
      if (stored && !isSessionFresh(stored)) useLock.getState().lock();
      apply(stored);
    });
    // Runs while signed out too: finishes any sign-out that happened offline.
    const unsubscribeNet = NetInfo.addEventListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) {
        flushRevocations();
        void get().verify();
      } else if (s.isConnected === false || s.isInternetReachable === false) {
        set({ verified: false }); // re-check for a revoked session on every reconnection
      }
    });
    return () => {
      stopped = true;
      data.subscription.unsubscribe();
      unsubscribeNet();
    };
  },

  signIn: async (email, password) => {
    // Never let the tail of a previous sign-out clear the session created here.
    await signOutInProgress;
    await verifying;
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) return describeAuthError(error.message);
    set({ verified: true, notice: null });
    return null;
  },

  verify: () => {
    const { status, verified, session } = get();
    if (status !== 'signed-in') return Promise.resolve(false);
    if (verified && isSessionFresh(session)) return Promise.resolve(true);
    verifying ??= checkWithServer()
      .catch(() => false)
      .finally(() => {
        verifying = null;
      });
    return verifying;
  },

  signOut: () => {
    if (signOutInProgress) return signOutInProgress;
    const ended = get().session;
    signOutInProgress = endLocalSession(ended).finally(() => {
      signOutInProgress = null;
    });
    // Leave protected screens immediately; the clean-up above continues behind the sign-in screen.
    set({ session: null, status: 'signed-out', verified: false, notice: null });
    return signOutInProgress;
  },
}));
