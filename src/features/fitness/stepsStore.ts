import { create } from 'zustand';
import { readCached, readMeta, writeChanges, writeMeta } from '@/data/local';
import { healthStatus, readSteps, requestSteps, type HealthStatus } from '@/integrations/healthConnect';
import { stableId } from '@/lib/stableId';
import { useAuth } from '@/stores/authStore';
import { stepsByDay } from './domain/steps';
import type { DailyActivity } from './domain/types';

const META = 'steps:last';
/** Health Connect shares about 30 days from before permission was given. Stay inside whole days of that. */
const FIRST_READ_DAYS = 28;
const LATER_READ_DAYS = 7;

interface StepsState {
  status: HealthStatus | 'checking';
  running: boolean;
  /** When steps were last read successfully. */
  lastSync: string | null;
  sources: string[];
  error: string | null;
  /** The permission question was answered no, or Android would not show it again. */
  declined: boolean;
  refresh: () => Promise<void>;
  connect: () => Promise<void>;
}

export const useSteps = create<StepsState>((set, get) => ({
  status: 'checking',
  running: false,
  lastSync: null,
  sources: [],
  error: null,
  declined: false,

  refresh: async () => {
    const uid = useAuth.getState().session?.user.id;
    if (get().running || !uid) return;
    set({ running: true });
    try {
      const saved = JSON.parse((await readMeta(META)) ?? 'null') as { at: string; sources: string[] } | null;
      if (saved) set({ lastSync: saved.at, sources: saved.sources });
      const status = await healthStatus();
      set({ status });
      if (status !== 'connected') return;
      const { days, sources } = stepsByDay(await readSteps(saved ? LATER_READ_DAYS : FIRST_READ_DAYS));
      const synced_at = new Date().toISOString();
      const known = new Map((await readCached<DailyActivity>('daily_activity')).map((r) => [r.activity_date, r.steps]));
      await writeChanges(
        days
          .filter((d) => known.get(d.date) !== d.steps && d.steps <= 200_000)
          .map((d) => ({
            table: 'daily_activity', id: stableId(uid, 'steps', d.date), op: 'insert' as const,
            values: { activity_date: d.date, steps: d.steps, source: 'health_connect', synced_at, deleted_at: null },
          })),
      );
      await writeMeta(META, JSON.stringify({ at: synced_at, sources }));
      set({ lastSync: synced_at, sources, error: null, declined: false });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) });
    } finally {
      set({ running: false });
    }
  },

  connect: async () => {
    try {
      const ok = await requestSteps();
      set({ declined: !ok, error: null });
      await get().refresh();
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) });
    }
  },
}));
