import type { Access } from './access';

/** Screens you may screenshot when the Settings switch is on. Anything not listed is always private. */
const SHAREABLE = new Set(['index', 'fitness', 'fit', 'career', 'work', 'settings']);

/** Is the screen on display always private? True for sign-in, unlock, Finances and any screen nobody has judged yet. */
export function alwaysPrivate(access: Access, segments: readonly string[]): boolean {
  if (access !== 'app') return true;
  const area = segments[0] === '(tabs)' ? (segments[1] ?? 'index') : (segments[0] ?? 'index');
  return !SHAREABLE.has(area);
}

interface ScreenState {
  access: Access;
  segments: readonly string[];
  /** The Settings switch. */
  screenshotsAllowed: boolean;
  /** TRACK has the focus: not in recent apps, not behind another window. */
  inFront: boolean;
  /** The installed build hides the recent-apps preview by itself. */
  recentsHidden: boolean;
}

/**
 * Should Android refuse to capture the screen? Blocking capture also blanks the recent-apps
 * preview, so a build that cannot hide the preview by itself blocks while TRACK is not in front.
 */
export function blocksCapture({ access, segments, screenshotsAllowed, inFront, recentsHidden }: ScreenState): boolean {
  return alwaysPrivate(access, segments) || !screenshotsAllowed || (!inFront && !recentsHidden);
}
