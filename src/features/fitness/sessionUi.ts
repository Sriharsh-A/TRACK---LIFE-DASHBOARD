import { create } from 'zustand';

/** Screen state of a running workout that must survive the app lock closing the screen. */
interface SessionUi {
  /** The session screen was open. Reopened after unlocking. */
  open: boolean;
  /** End of the current rest, as a clock time, so it stays right in the background. */
  restEndsAt: number | null;
  restTotal: number;
  /** Start of a running stopwatch for a timed exercise. */
  watchStartedAt: number | null;
  setOpen: (open: boolean) => void;
  /** The workout ended. */
  clear: () => void;
  startRest: (seconds: number) => void;
  addRest: (seconds: number) => void;
  endRest: () => void;
  setWatch: (at: number | null) => void;
}

export const useSessionUi = create<SessionUi>((set, get) => ({
  open: false,
  restEndsAt: null,
  restTotal: 0,
  watchStartedAt: null,
  setOpen: (open) => set({ open }),
  clear: () => set({ open: false, restEndsAt: null, watchStartedAt: null }),
  startRest: (seconds) => set({ restEndsAt: seconds > 0 ? Date.now() + seconds * 1000 : null, restTotal: seconds }),
  addRest: (seconds) => {
    const { restEndsAt, restTotal } = get();
    if (restEndsAt) set({ restEndsAt: restEndsAt + seconds * 1000, restTotal: restTotal + seconds });
  },
  endRest: () => set({ restEndsAt: null }),
  setWatch: (watchStartedAt) => set({ watchStartedAt }),
}));
