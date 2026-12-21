import { readdirSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import { alwaysPrivate, blocksCapture } from '@/stores/screenPolicy';

const prefs = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-sqlite/kv-store', () => ({ default: { getItemSync: (k: string) => prefs.get(k) ?? null, setItemSync: (k: string, v: string) => void prefs.set(k, v) } }));
const { usePrivacy } = await import('@/stores/privacyStore');

const on = { access: 'app', segments: ['fit', 'session'], screenshotsAllowed: true, inFront: true, recentsHidden: true } as const;
beforeEach(() => prefs.clear());

it('allows screenshots on every Fitness screen', () => {
  const screens = readdirSync('src/app/fit').filter((f) => f !== '_layout.tsx').map((f) => f.replace('.tsx', ''));
  expect(screens).toContain('session');
  for (const s of screens) expect(blocksCapture({ ...on, segments: ['fit', s] }), s).toBe(false);
  expect(blocksCapture({ ...on, segments: ['(tabs)', 'fitness'] })).toBe(false);
});

it('blocks them everywhere when the switch is off', () => {
  for (const segments of [['fit', 'session'], ['(tabs)'], ['(tabs)', 'settings']]) expect(blocksCapture({ ...on, segments, screenshotsAllowed: false })).toBe(true);
});

it('never allows them on sign-in, unlock, Finances or an unknown screen, whatever the switch says', () => {
  for (const access of ['resolving', 'misconfigured', 'sign-in', 'unlock'] as const) expect(blocksCapture({ ...on, access })).toBe(true);
  for (const segments of [['(tabs)', 'finances'], ['finances'], ['money', 'import'], ['(tabs)', 'new-tab']]) {
    expect(alwaysPrivate('app', segments)).toBe(true);
    expect(blocksCapture({ ...on, segments })).toBe(true);
  }
});

it('hides the recent-apps preview while screenshots are allowed', () => {
  expect(blocksCapture({ ...on, inFront: false, recentsHidden: false })).toBe(true); // older build: block while away
  expect(blocksCapture({ ...on, inFront: false, recentsHidden: true })).toBe(false); // new build: Android does it
});

it('stays private until the choice is read, defaults to on and is remembered', () => {
  expect(usePrivacy.getState().screenshotsAllowed).toBe(false);
  usePrivacy.getState().hydrate();
  expect(usePrivacy.getState().screenshotsAllowed).toBe(true);
  usePrivacy.getState().setScreenshotsAllowed(false);
  usePrivacy.setState({ screenshotsAllowed: true });
  usePrivacy.getState().hydrate();
  expect(usePrivacy.getState().screenshotsAllowed).toBe(false);
});
