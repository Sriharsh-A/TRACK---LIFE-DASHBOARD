import { create } from 'zustand';
import Storage from 'expo-sqlite/kv-store';

const PREF_KEY = 'track.screenshots.allowed';

interface PrivacyState {
  /** Your choice in Settings. Defaults to on. Never applies to sign-in, unlock or Finances. */
  screenshotsAllowed: boolean;
  inFront: boolean;
  hydrate: () => void;
  setScreenshotsAllowed: (allowed: boolean) => void;
  setInFront: (inFront: boolean) => void;
}

export const usePrivacy = create<PrivacyState>((set) => ({
  screenshotsAllowed: false, // private until the stored choice is read
  inFront: true,
  hydrate: () => set({ screenshotsAllowed: Storage.getItemSync(PREF_KEY) !== '0' }),
  setScreenshotsAllowed: (screenshotsAllowed) => {
    Storage.setItemSync(PREF_KEY, screenshotsAllowed ? '1' : '0');
    set({ screenshotsAllowed });
  },
  setInFront: (inFront) => set({ inFront }),
}));
