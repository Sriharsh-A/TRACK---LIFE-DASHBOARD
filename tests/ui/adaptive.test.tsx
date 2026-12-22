// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { trainingLog } from '@/features/fitness/domain/adapt';
import { exerciseBySlug } from '@/features/fitness/domain/exercises';
import { performanceHistory } from '@/features/fitness/domain/session';
import { estimateTargets } from '@/features/fitness/domain/targets';
import type { FitnessProfile, Limitation, Workout, WorkoutExercise, WorkoutSet } from '@/features/fitness/domain/types';
import { useSessionUi } from '@/features/fitness/sessionUi';
import { person } from '../fitness/simulate';

const state = vi.hoisted(() => ({ data: {} as Record<string, unknown>, params: {} as Record<string, string>, push: vi.fn() }));
const repo = vi.hoisted(() =>
  Object.fromEntries(
    ['discardWorkout', 'finishWorkout', 'logSet', 'replaceExercise', 'setPaused', 'skipExercise', 'undoSet', 'skipWorkout', 'startWorkout', 'rateExercise', 'reportPain', 'resolvePain',
      'clearMovements', 'addLimitation', 'endLimitation', 'reviewCalories', 'saveFitness', 'saveProfile', 'completeSetup', 'ensurePlan', 'logBody', 'logFood', 'deleteFoodLog', 'saveCustomFood', 'deleteCustomFood',
    ].map((n) => [n, vi.fn(() => Promise.resolve())]),
  ) as Record<string, ReturnType<typeof vi.fn>>);
vi.mock('react-native', async () => (await import('./native')).reactNative);
vi.mock('react-native-reanimated', async () => (await import('./native')).reanimated);
vi.mock('react-native-gesture-handler', async () => (await import('./native')).gestures);
vi.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
vi.mock('react-native-svg', async () => (await import('./native')).svg);
vi.mock('react-native-safe-area-context', async () => (await import('./native')).safeArea);
vi.mock('expo-haptics', async () => (await import('./native')).haptics);
vi.mock('expo-linear-gradient', async () => (await import('./native')).gradient);
vi.mock('expo-keep-awake', () => ({ useKeepAwake: () => undefined }));
vi.mock('expo-router', () => ({ router: { push: state.push, replace: vi.fn(), back: vi.fn(), canGoBack: () => true }, useLocalSearchParams: () => state.params }));
vi.mock('expo-sqlite/kv-store', () => ({ default: { getItemSync: () => null, setItemSync: () => undefined } }));
vi.mock('@/data/queryClient', () => ({ useTable: () => ({ data: [] }) }));
vi.mock('@/features/fitness/repo', () => ({ ...repo, conflictsWith: () => false }));
vi.mock('@/features/fitness/useFitness', () => ({ useFitness: () => state.data, useFoodLogs: () => (state.data.foodLogs as unknown[]) ?? [] }));

const { Alert } = await import('react-native');
const { default: SessionScreen } = await import('@/app/fit/session');
const { default: PreviewScreen } = await import('@/app/fit/preview');
const { default: ProfileScreen } = await import('@/app/fit/profile');
const { default: FoodScreen } = await import('@/app/fit/food');
const { default: SetupScreen } = await import('@/app/fit/setup');

const TODAY = '2026-12-21';
const T0 = Date.parse(`${TODAY}T10:00:00Z`);
interface Extra { running?: Workout | null; items?: WorkoutExercise[]; sets?: WorkoutSet[]; limitations?: Limitation[] }
function setData(fitness: FitnessProfile, { running = null, items = [], sets = [], limitations = [] }: Extra = {}, more = {}) {
  const estimate = estimateTargets({ kg: 95, heightCm: 172, age: 30, sex: 'male', activity: 'light', goals: fitness.goals, targetKg: 80, pace: fitness.deficit_pace, flags: fitness.health_flags ?? [] });
  state.data = {
    loading: false, error: null, today: TODAY, profile: { date_of_birth: '1996-05-05', country: 'India' }, fitness, limitations, workouts: running ? [running] : [], items, sets, body: [], weights: [{ date: TODAY, kg: 95 }],
    current: { date: TODAY, kg: 95 }, history: performanceHistory([], items, sets), training: trainingLog(fitness, [], items, sets, TODAY), estimate, unit: 'metric', running, calories: estimate?.calories, protein: estimate?.protein, ...more,
  };
}
const running = { id: 'w', title: 'Full body', status: 'in_progress', mode: 'home', started_at: new Date(T0).toISOString(), paused_at: null, paused_seconds: 0 } as unknown as Workout;
const item = (slug: string, order: number, over: Partial<WorkoutExercise> = {}): WorkoutExercise => ({
  id: `i${order}`, workout_id: 'w', exercise_id: exerciseBySlug.get(slug)!.id, order_index: order, target_sets: 2, target_reps: '8-12', target_rest_seconds: 45, target_weight_kg: null, note: null, status: 'pending', replaced_by_exercise_id: null, ...over,
});
const set = (of: string, n: number): WorkoutSet => ({ id: `${of}-${n}`, workout_exercise_id: of, set_number: n, reps: 10, weight_kg: 9, duration_seconds: null });

let root: Root;
let host: HTMLElement;
const render = (node: ReactNode) => act(() => root.render(node));
const text = () => host.textContent ?? '';
const control = (label: string) => [...host.querySelectorAll('[role="button"],[role="radio"],[role="checkbox"],button')].find((e) => e.getAttribute('aria-label') === label || e.textContent === label);
const press = async (label: string) => {
  const el = control(label);
  expect(el, label).toBeTruthy();
  await act(async () => void el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
};
const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
/** Answers the next question box with the button of that name. */
const answer = (label: string) =>
  vi.spyOn(Alert, 'alert').mockImplementation((_title, _text, buttons) => {
    const b = buttons?.find((x) => x.text === label);
    expect(b, label).toBeTruthy();
    void b!.onPress?.();
  });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ now: T0 });
  state.params = {};
  useSessionUi.getState().clear();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('shows strength and cardio apart, and parts that add up to the total', () => {
  setData(person());
  render(<PreviewScreen />);
  const total = Number(/About (\d+) min/.exec(text())![1]);
  expect(total).toBeGreaterThanOrEqual(57);
  expect(total).toBeLessThanOrEqual(65);
  const part = (name: string) => Number(new RegExp(`${name}[^0-9]*?(\\d+) min`).exec([...host.querySelectorAll('*')].map((e) => e.textContent!).filter((t) => t.startsWith(name) && t.endsWith(' min')).sort((a, b) => a.length - b.length)[0]!.replace(/\d+ min lifting.*exercises/, ''))![1]);
  expect(part('Warm-up') + part('Strength') + part('Cardio') + part('Cool-down')).toBe(total);
});

it('explains an unsuitable 90 minutes and switches to the alternative', async () => {
  setData(person());
  render(<PreviewScreen />);
  await press('90 min');
  expect(text()).toMatch(/min instead of 90/);
  await press('60 min');
  expect(text()).not.toMatch(/instead of/);
});

it('asks the health questions before a first workout', async () => {
  setData(person({ health_flags: undefined }));
  render(<PreviewScreen />);
  await press('Answer the health check');
  expect(state.push).toHaveBeenCalledWith({ pathname: '/fit/setup', params: { step: 'health' } });
  expect(repo.startWorkout).not.toHaveBeenCalled();
});

it('sends the tired answer with the workout', async () => {
  setData(person());
  render(<PreviewScreen />);
  await press('Tired');
  await press('Start workout');
  expect(repo.startWorkout).toHaveBeenCalledWith(expect.objectContaining({ tired: true, minutes: 60 }));
});

it('takes paired exercises in turns', () => {
  const items = [item('goblet_squat', 0, { pair: 0 }), item('dumbbell_floor_press', 1, { pair: 0 })];
  const heading = () => host.querySelector('[role="heading"]')!.textContent;
  const seen: (string | null)[] = [];
  for (const sets of [[], [set('i0', 1)], [set('i0', 1), set('i1', 1)]]) {
    setData(person(), { running, items, sets });
    render(<SessionScreen key={sets.length} />);
    seen.push([...host.querySelectorAll('h1,h2,[role="heading"]')].map((h) => h.textContent).find((t) => /Goblet|floor press/i.test(t ?? '')) ?? heading());
  }
  expect(seen).toEqual(['Goblet squat', 'Dumbbell floor press', 'Goblet squat']);
});

it('asks for effort after the last set, optionally, and saves it', async () => {
  const items = [item('goblet_squat', 0), item('dumbbell_floor_press', 1)];
  setData(person(), { running, items, sets: [set('i0', 1)] });
  render(<SessionScreen />);
  expect(text()).not.toContain('How was that?');
  await press('Log set');
  expect(repo.logSet).toHaveBeenCalledTimes(1);
  expect(text()).toContain('How was that?');
  await press('1 or 2');
  expect(repo.rateExercise).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'i0' }), { reps_left: 1 });
  await press('Too difficult');
  expect(repo.rateExercise).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'i0' }), { feedback: ['difficult'] });
  await press('Close the question');
  expect(text()).not.toContain('How was that?');
});

it('tells pain from effort: only pain stops the exercise', async () => {
  setData(person(), { running, items: [item('dumbbell_floor_press', 0)] });
  render(<SessionScreen />);
  const alert = answer('Just tired');
  await press('It hurts');
  expect(alert.mock.calls[0]![1]).toMatch(/Burning or heavy muscles are normal/);
  expect(repo.reportPain).not.toHaveBeenCalled();
  answer('It hurts');
  await press('It hurts');
  expect(repo.reportPain).toHaveBeenCalledWith(expect.objectContaining({ id: 'i0' }));
  expect(text()).toContain('leaves this exercise out');
  expect(control('Log set')).toBeFalsy();
});

it('logs cardio in minutes', async () => {
  setData(person(), { running, items: [item('march_in_place', 0, { target_sets: 1, target_reps: '1200s' })] });
  render(<SessionScreen />);
  expect(field('Minutes').value).toBe('20');
  await press('Log cardio');
  expect(repo.logSet).toHaveBeenCalledWith(expect.anything(), { reps: null, weight_kg: null, duration_seconds: 1200 });
});

it('shows both dumbbells together if you write them that way, with the plates to load', async () => {
  setData(person({ dumbbell_basis: 'total' }), { running, items: [item('dumbbell_floor_press', 0, { target_weight_kg: 9 })] });
  render(<SessionScreen />);
  expect(field('Both').value).toBe('18');
  expect(text()).toContain('Plates on each end: 2.5 + 1.25 kg');
  await press('Decrease Both');
  expect(field('Both').value).toBe('13');
  await press('Log set');
  expect(repo.logSet).toHaveBeenCalledWith(expect.anything(), { reps: 8, weight_kg: 13, duration_seconds: null });
});

it('allows a movement again only after "a professional allowed it"', async () => {
  const knee: Limitation = { id: 'l', body_area: 'knee', description: null, severity: 'mild', avoid_tags: ['knee', 'impact'], active: true };
  setData(person(), { limitations: [knee] });
  render(<ProfileScreen />);
  await press('Knee: allowed again, None');
  await press('Bending or loading the knees');
  answer('No');
  await press('Save');
  expect(repo.clearMovements).not.toHaveBeenCalled();
  answer('Yes, they did');
  await press('Save');
  expect(repo.clearMovements).toHaveBeenCalledWith('l', ['knee']);
});

it('explains which body weight the protein uses, and offers a gentler pace', async () => {
  setData(person());
  render(<FoodScreen />);
  await press('Change targets');
  expect(text()).toMatch(/adjusted weight/);
  expect(text()).toMatch(/never above 500 kcal/);
  await press('Gentle');
  expect(repo.saveFitness).toHaveBeenCalledWith({ deficit_pace: 'gentle' });
});

it('health check: "None" and an answer cannot both be on, and a new answer needs a new clearance', async () => {
  state.params = { step: 'health' };
  setData(person({ health_flags: ['condition'], health_cleared_on: '2026-12-01' }));
  render(<SetupScreen />);
  await press('Kidney disease');
  await press('Save');
  expect(repo.saveFitness).toHaveBeenLastCalledWith({ health_flags: ['condition', 'kidney'], health_cleared_on: null });
  render(<SetupScreen key="again" />);
  await press('None of these');
  await press('Save');
  expect(repo.saveFitness).toHaveBeenLastCalledWith({ health_flags: [], health_cleared_on: null });
});
