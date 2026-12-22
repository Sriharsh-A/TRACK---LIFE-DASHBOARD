import { create } from 'zustand';
import NetInfo from '@react-native-community/netinfo';
import { cacheServerRows, readMeta, writeMeta } from '@/data/local';
import { pushOutbox } from '@/data/sync/engine';
import { pullTables, type ServerRow } from '@/data/sync/pull';
import { createSqliteOutbox, outboxCounts, retryFailed } from '@/data/sync/sqliteOutbox';
import { createSupabaseRemote } from '@/data/sync/supabaseRemote';
import { getDb } from '@/data/sqlite/db';
import { supabase } from '@/data/supabase';
import { useAuth } from './authStore';

/** Tables kept on the phone. Parents before children. */
export const PULL_TABLES = [
  'profiles', 'fitness_profiles', 'physical_limitations', 'workouts', 'workout_exercises', 'workout_sets',
  'daily_activity', 'body_metrics', 'custom_foods', 'food_logs',
  'career_profiles', 'career_goals', 'skills', 'learning_modules', 'skill_assessments', 'study_tasks', 'study_days', 'study_sessions',
  'revision_cards', 'projects', 'resumes', 'certifications', 'applications', 'interviews', 'interview_answers',
] as const;

function pullFromServer(): Promise<boolean> {
  return pullTables(PULL_TABLES, {
    async fetchPage(table, since, offset, limit) {
      const { data, error } = await supabase()
        .from(table)
        .select('*')
        .gte('updated_at', since)
        .order('updated_at')
        .order('id')
        .range(offset, offset + limit - 1);
      if (error) throw new Error(error.message);
      return data as ServerRow[];
    },
    save: cacheServerRows,
    getCursor: (table) => readMeta(`pull:${table}`),
    setCursor: (table, value) => writeMeta(`pull:${table}`, value),
    cancelled: () => !useAuth.getState().verified,
  });
}

interface SyncState {
  /** Your server data has been downloaded to this phone at least once. */
  hydrated: boolean;
  online: boolean;
  running: boolean;
  pending: number;
  failed: number;
  lastSyncAt: number | null;
  lastError: string | null;
  refreshCounts: () => Promise<void>;
  syncNow: () => Promise<void>;
  retryFailed: () => Promise<void>;
  start: () => () => void;
}

export const useSync = create<SyncState>((set, get) => ({
  hydrated: false,
  online: true,
  running: false,
  pending: 0,
  failed: 0,
  lastSyncAt: null,
  lastError: null,

  refreshCounts: async () => {
    const counts = await outboxCounts(await getDb());
    set({ ...counts, hydrated: (await readMeta('hydrated')) === '1' });
  },

  syncNow: async () => {
    if (get().running || !get().online || useAuth.getState().status !== 'signed-in') {
      await get().refreshCounts().catch(() => undefined);
      return;
    }
    set({ running: true });
    let failure: string | null = null;
    try {
      // Nothing is sent until the server has confirmed the session since the last reconnection.
      if (!(await useAuth.getState().verify())) return;
      const db = await getDb();
      const store = createSqliteOutbox(db);
      const remote = createSupabaseRemote(supabase());
      // Drain in batches until nothing is due or a retryable error defers the queue.
      for (let i = 0; i < 20 && useAuth.getState().verified; i++) {
        const r = await pushOutbox(store, remote, { now: Date.now });
        if (r.lastError) failure = r.lastError;
        if (r.pushed + r.failedPermanently === 0 || r.deferred > 0) break;
      }
      if (await pullFromServer()) {
        await writeMeta('hydrated', '1');
        set({ lastSyncAt: Date.now(), lastError: failure });
      }
    } catch (e) {
      set({ lastError: failure ?? (e instanceof Error ? e.message : String(e)) });
    } finally {
      set({ running: false });
      // A database problem is reported by its own screen, not as a sync error.
      await get().refreshCounts().catch(() => undefined);
    }
  },

  retryFailed: async () => {
    await retryFailed(await getDb());
    await get().syncNow();
  },

  start: () => {
    const unsubNet = NetInfo.addEventListener((s) => {
      const online = !!s.isConnected && s.isInternetReachable !== false;
      const wasOffline = !get().online;
      set({ online });
      if (online && wasOffline) void get().syncNow();
    });
    const timer = setInterval(() => void get().syncNow(), 60_000);
    void get().syncNow();
    return () => {
      unsubNet();
      clearInterval(timer);
    };
  },
}));

let debounce: ReturnType<typeof setTimeout> | null = null;
/** Ask for a sync soon (debounced so a burst of writes becomes one push). */
export function requestSync() {
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => {
    debounce = null;
    void useSync.getState().syncNow();
  }, 800);
}
