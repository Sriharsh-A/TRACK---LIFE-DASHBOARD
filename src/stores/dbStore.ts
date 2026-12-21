import { create } from 'zustand';
import { getDb, resetLocalDatabase } from '@/data/sqlite/db';
import { LocalDatabaseError, type DbProblem } from '@/data/sqlite/dbKey';

interface DbState {
  /** Set when saved data cannot be opened safely. Nothing is stored until it is solved. */
  problem: DbProblem | 'other' | null;
  detail: string | null;
  busy: boolean;
  check: () => Promise<void>;
  /** Deletes the unreadable database on this phone. Only call after the user confirmed. */
  reset: () => Promise<void>;
}

export const useDb = create<DbState>((set, get) => ({
  problem: null,
  detail: null,
  busy: false,
  check: async () => {
    set({ busy: true });
    try {
      await getDb();
      set({ problem: null, detail: null });
    } catch (e) {
      set({ problem: e instanceof LocalDatabaseError ? e.problem : 'other', detail: e instanceof Error ? e.message : String(e) });
    } finally {
      set({ busy: false });
    }
  },
  reset: async () => {
    await resetLocalDatabase();
    await get().check();
  },
}));
