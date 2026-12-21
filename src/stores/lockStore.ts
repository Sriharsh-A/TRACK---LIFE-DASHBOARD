import { create } from 'zustand';
import Storage from 'expo-sqlite/kv-store';

const PREF_KEY = 'track.biometric-lock.enabled';
/** Re-lock after the app has been in the background this long. */
export const RELOCK_AFTER_MS = 60_000;

interface LockState {
  /** User preference. Defaults to on. */
  enabled: boolean;
  /** True when the UI must show the unlock screen, whatever the preference says. */
  locked: boolean;
  backgroundedAt: number | null;
  /** Hide everything while the app is not in front, until the lock decision on return is made. */
  covered: boolean;
  hydrate: () => void;
  setEnabled: (enabled: boolean) => void;
  unlock: () => void;
  lock: () => void;
  onBackground: (now: number) => void;
  /** `force`: re-lock even if the preference is off (the login has expired). */
  onForeground: (now: number, force?: boolean) => void;
}

export const useLock = create<LockState>((set, get) => ({
  enabled: true,
  locked: true,
  backgroundedAt: null,
  covered: false,

  hydrate: () => {
    const stored = Storage.getItemSync(PREF_KEY);
    const enabled = stored === null ? true : stored === '1';
    set({ enabled, locked: enabled });
  },

  setEnabled: (enabled) => {
    Storage.setItemSync(PREF_KEY, enabled ? '1' : '0');
    set({ enabled, locked: false });
  },

  unlock: () => set({ locked: false }),

  lock: () => set({ locked: true }),

  onBackground: (now) => set({ backgroundedAt: now, covered: true }),

  onForeground: (now, force = false) => {
    const { enabled, backgroundedAt } = get();
    if ((enabled || force) && backgroundedAt !== null && now - backgroundedAt >= RELOCK_AFTER_MS) {
      set({ locked: true });
    }
    set({ backgroundedAt: null, covered: false }); // only after the lock decision
  },
}));
