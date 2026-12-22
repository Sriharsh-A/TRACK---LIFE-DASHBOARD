// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({
  verified: true,
  profile: {} as Record<string, unknown>,
  sync: {} as Record<string, unknown>,
  data: {} as Record<string, unknown>,
  steps: [] as unknown[],
  career: {} as Record<string, unknown>,
  navigate: vi.fn(),
  push: vi.fn(),
}));
vi.mock('react-native', async () => (await import('./native')).reactNative);
vi.mock('react-native-reanimated', async () => (await import('./native')).reanimated);
vi.mock('react-native-gesture-handler', async () => (await import('./native')).gestures);
vi.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
vi.mock('react-native-svg', async () => (await import('./native')).svg);
vi.mock('react-native-safe-area-context', async () => (await import('./native')).safeArea);
vi.mock('expo-haptics', async () => (await import('./native')).haptics);
vi.mock('expo-linear-gradient', async () => (await import('./native')).gradient);
vi.mock('expo-router', () => ({ router: { push: s.push, navigate: s.navigate }, useFocusEffect: () => undefined }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => s.profile }));
vi.mock('@/data/supabase', () => ({ supabase: vi.fn() }));
vi.mock('@/stores/authStore', () => ({ useAuth: (pick: (x: unknown) => unknown) => pick({ verified: s.verified }) }));
vi.mock('@/stores/syncStore', () => ({ useSync: () => s.sync }));
vi.mock('@/features/fitness/repo', () => ({ ensurePlan: vi.fn() }));
vi.mock('@/features/fitness/stepsStore', () => ({ useSteps: (pick: (x: unknown) => unknown) => pick({ running: false }) }));
vi.mock('@/features/fitness/useFitness', () => ({ useFitness: () => s.data, useStepRows: () => s.steps }));
vi.mock('@/features/career/useCareer', () => ({ useCareer: () => s.career }));

const { default: HomeScreen } = await import('@/app/(tabs)/index');

let root: Root;
let host: HTMLElement;
const show = () => act(() => root.render(<HomeScreen />));
const button = (label: string) => host.querySelector<HTMLElement>(`button[aria-label^="${label}"], [role="button"][aria-label^="${label}"]`);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  s.verified = true;
  s.profile = { data: { display_name: 'Sam' }, isSuccess: true };
  s.sync = { online: true, running: false, pending: 0, failed: 0, lastSyncAt: Date.now(), lastError: null, refreshCounts: async () => undefined, syncNow: vi.fn(), retryFailed: vi.fn() };
  s.data = { loading: false, error: null, today: '2026-12-22', fitness: { setup_completed_at: 'x', daily_step_target: 8000 }, limitations: [], history: new Map(), workouts: [], running: null, profile: null };
  s.steps = [];
  s.career = { loading: false, error: null, career: null };
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

it('stays quiet when everything is synced', () => {
  show();
  expect(host.textContent).toContain('Everything is synced');
  expect(button('Sync now')).toBeNull();
});

it('says so, and offers the sync controls, when something needs attention', () => {
  s.verified = false;
  s.sync = { ...s.sync, online: false };
  show();
  expect(host.textContent).toContain('Not connected');
  expect(host.textContent).not.toContain('Everything is synced');

  s.verified = true;
  s.profile = { isError: true, error: new Error('Timed out') };
  s.sync = { ...s.sync, online: true, failed: 2, lastError: 'Rejected' };
  show();
  expect(host.textContent).toContain('Timed out. Anything you enter is still saved on this phone.');
  act(() => button('Retry failed')!.click());
  expect(s.sync.retryFailed).toHaveBeenCalled();
});

it('never invents steps, and does not offer modules that do not exist', () => {
  show();
  expect(button('Steps today: no data')).toBeTruthy();
  expect(host.textContent).toContain('Not built yet');
  expect(button('Finances')).toBeNull();
  expect(button('Fitness')).toBeTruthy();
});

it('says what is left for Career today, and that it is not set up before that', () => {
  show();
  expect(host.textContent).toContain('Not set up yet');
  s.career = { loading: false, error: null, career: { plan: { tasks: [{ done: true }, { done: false }] } } };
  show();
  expect(host.textContent).toContain('1 of 2 done today');
  act(() => button('Career')!.click());
  expect(s.navigate).toHaveBeenCalledWith('/career');
});
