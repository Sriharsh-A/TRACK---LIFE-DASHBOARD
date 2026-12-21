import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useSegments } from 'expo-router';
import { recentsHidden, setCaptureBlocked } from '@/integrations/screenPrivacy';
import type { Access } from '@/stores/access';
import { usePrivacy } from '@/stores/privacyStore';
import { blocksCapture } from '@/stores/screenPolicy';

/** Keeps Android's capture blocking in step with the screen on display and the Settings switch. */
export function useScreenPrivacy(access: Access) {
  const segments: readonly string[] = useSegments();
  const screenshotsAllowed = usePrivacy((s) => s.screenshotsAllowed);
  const inFront = usePrivacy((s) => s.inFront);
  const blocked = blocksCapture({ access, segments, screenshotsAllowed, inFront, recentsHidden });

  useEffect(() => {
    const { hydrate, setInFront } = usePrivacy.getState();
    hydrate();
    const subs = [
      // Opening recent apps takes the focus away before the app counts as in the background.
      AppState.addEventListener('blur', () => setInFront(false)),
      AppState.addEventListener('focus', () => setInFront(true)),
      AppState.addEventListener('change', (state) => setInFront(state === 'active')),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  useEffect(() => setCaptureBlocked(blocked), [blocked, inFront]);
}
