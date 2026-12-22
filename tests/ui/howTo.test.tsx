// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXERCISES, type Exercise } from '@/features/fitness/domain/exercises';
import { instructionsFor } from '@/features/fitness/domain/guides';
import type { FitnessProfile, Workout, WorkoutExercise, WorkoutSet } from '@/features/fitness/domain/types';
import { useSessionUi } from '@/features/fitness/sessionUi';
import { back } from './native';

const state = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
const repo = vi.hoisted(() => ({
  conflictsWith: vi.fn(() => false), discardWorkout: vi.fn(), finishWorkout: vi.fn(), logSet: vi.fn(), replaceExercise: vi.fn(),
  setPaused: vi.fn(), skipExercise: vi.fn(), undoSet: vi.fn(), skipWorkout: vi.fn(), startWorkout: vi.fn(),
}));
vi.mock('react-native', async () => (await import('./native')).reactNative);
vi.mock('react-native-reanimated', async () => (await import('./native')).reanimated);
vi.mock('react-native-gesture-handler', async () => (await import('./native')).gestures);
vi.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
vi.mock('react-native-svg', async () => (await import('./native')).svg);
vi.mock('react-native-safe-area-context', async () => (await import('./native')).safeArea);
vi.mock('expo-haptics', async () => (await import('./native')).haptics);
vi.mock('expo-linear-gradient', async () => (await import('./native')).gradient);
vi.mock('expo-keep-awake', () => ({ useKeepAwake: () => undefined }));
vi.mock('expo-router', () => ({ router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({}) }));
vi.mock('expo-sqlite/kv-store', () => ({ default: { getItemSync: () => null, setItemSync: () => undefined } }));
vi.mock('@/features/fitness/repo', () => repo);
vi.mock('@/features/fitness/useFitness', () => ({ useFitness: () => state.data }));

const { default: SessionScreen } = await import('@/app/fit/session');
const { default: PreviewScreen } = await import('@/app/fit/preview');

const fitness: FitnessProfile = {
  id: 'p', height_cm: 175, target_weight_kg: 70, start_weight_kg: 80, goals: ['build_muscle'], fitness_level: 'beginner', workout_location: 'home',
  equipment: ['dumbbells'], dumbbell_weights_kg: [5, 7.5, 10], workout_space: 'standard', preferred_minutes: 40, workout_days: [1, 3, 5], training_mode: 'home',
  split: 'auto', diet_preferences: [], daily_step_target: 8000, unit_system: 'metric', sex: null, activity_level: 'light', calorie_target: null, protein_target_g: null, setup_completed_at: 'x',
};
const T0 = Date.parse('2026-12-21T10:00:00Z');
function setData(exercise: Exercise, logged = 0) {
  const workout = { id: 'w', title: 'Full body', status: 'in_progress', mode: 'home', started_at: new Date(T0).toISOString(), paused_at: null, paused_seconds: 0 } as unknown as Workout;
  const item = { id: 'i', workout_id: 'w', exercise_id: exercise.id, status: 'pending', order_index: 0, target_sets: 3, target_reps: '8-12', target_weight_kg: null, target_rest_seconds: 60, note: null } as unknown as WorkoutExercise;
  const sets = Array.from({ length: logged }, (_, n) => ({ id: `s${n}`, workout_exercise_id: 'i', set_number: n + 1, reps: 10, weight_kg: 5, duration_seconds: null })) as unknown as WorkoutSet[];
  state.data = { loading: false, fitness, running: workout, items: [item], sets, limitations: [], history: new Map(), unit: 'metric', workouts: [], today: '2026-12-21' };
}

let root: Root;
let host: HTMLElement;
const render = (node: React.ReactNode) => act(() => root.render(node));
const press = (el: Element | undefined | null) => {
  expect(el).toBeTruthy();
  act(() => void el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
};
const texts = (text: string) => [...host.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent === text);
const labelled = (label: string) => host.querySelector(`[aria-label="${label}"]`);
const sheetOpen = () => texts('HOW TO').length === 1;
const input = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
function type(el: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function expectFullSheet(e: Exercise) {
  const info = instructionsFor(e);
  for (const title of ['Target muscles', 'Equipment', 'Starting position', 'Step by step', 'Breathing', 'Common mistakes', 'Safety']) expect(texts(title).length, `${e.slug}: ${title}`).toBe(1);
  for (const line of [info.name, info.start, info.breathing, ...info.muscles, ...info.equipment, ...info.steps, ...info.mistakes, ...info.safety]) expect(texts(line).length, `${e.slug}: ${line}`).toBeGreaterThan(0);
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ now: T0 });
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
  useSessionUi.getState().clear();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('How to, during a workout', () => {
  it('opens the full instructions for every exercise, offline', () => {
    for (const e of EXERCISES) {
      setData(e);
      render(<SessionScreen key={e.id} />);
      expect(sheetOpen()).toBe(false);
      press(texts('How to')[0]); // the words themselves, where a thumb lands
      expect(sheetOpen(), e.slug).toBe(true);
      expectFullSheet(e);
      press(host.querySelectorAll('[aria-label="Close"]')[1]);
      expect(sheetOpen()).toBe(false);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps typed values, sets, rest timer and workout time', () => {
    setData(EXERCISES.find((e) => e.slug === 'goblet_squat')!, 1);
    render(<SessionScreen />);
    type(input('Weight'), '7.5');
    type(input('Reps'), '11');
    act(() => useSessionUi.getState().startRest(60));
    const weightField = input('Weight');
    const restEndsAt = useSessionUi.getState().restEndsAt;

    press(texts('How to')[0]);
    act(() => void vi.advanceTimersByTime(20_000));
    expect(texts('0:40')).toHaveLength(1); // both clocks kept running under the sheet
    expect(texts('0:20')).toHaveLength(1);
    press(host.querySelector('[aria-label="Close"]')); // the dark area above the sheet

    expect(sheetOpen()).toBe(false);
    expect(input('Weight')).toBe(weightField); // same field, never remounted
    expect(input('Weight').value).toBe('7.5');
    expect(input('Reps').value).toBe('11');
    expect(useSessionUi.getState().restEndsAt).toBe(restEndsAt);
    expect(texts('1 of 3 sets').length).toBeGreaterThan(0);
    for (const [name, fn] of Object.entries(repo)) if (name !== 'conflictsWith') expect(fn, name).not.toHaveBeenCalled();
  });

  it('keeps a running stopwatch, and the back button closes only the sheet', () => {
    setData(EXERCISES.find((e) => e.slug === 'plank')!);
    render(<SessionScreen />);
    press(labelled('Start stopwatch'));
    const started = useSessionUi.getState().watchStartedAt;
    expect(started).toBe(T0);
    press(texts('How to')[0]);
    act(() => void vi.advanceTimersByTime(5000));
    let handled = false;
    act(() => void (handled = back.at(-1)!()));
    expect(handled).toBe(true);
    expect(sheetOpen()).toBe(false);
    expect(back).toHaveLength(0);
    expect(useSessionUi.getState()).toMatchObject({ watchStartedAt: started, open: true });
    expect(labelled('Stop at 0:05')).toBeTruthy();
  });
});

it('opens from the words "How to" on every line of a workout preview', () => {
  setData(EXERCISES[0]!);
  render(<PreviewScreen />);
  const count = texts('How to').length;
  expect(count).toBeGreaterThan(2);
  for (let n = 0; n < count; n++) {
    press(texts('How to')[n]);
    expect(sheetOpen()).toBe(true);
    const shown = EXERCISES.find((e) => texts(e.name).length === 2)!; // in the list and as the sheet's title
    expectFullSheet(shown);
    press(host.querySelector('[aria-label="Close"]'));
  }
});
