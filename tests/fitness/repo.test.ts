import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as device from '../auth/device';
import { factoryReset, killApp, setOnline } from '../auth/device';
import { addDays, dateKey, weekday } from '@/features/fitness/domain/dates';
import { exerciseBySlug, type Exercise } from '@/features/fitness/domain/exercises';
import type { StepGroup } from '@/features/fitness/domain/steps';
import type { FitnessProfile, Workout, WorkoutExercise, WorkoutSet } from '@/features/fitness/domain/types';

const health = { status: 'connected', grant: true, groups: [] as StepGroup[], asked: [] as number[] };
vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) }, Platform: { OS: 'android' } }));
vi.mock('@react-native-community/netinfo', () => ({ default: device.netInfo }));
vi.mock('expo-crypto', () => device.expoCrypto);
vi.mock('expo-secure-store', () => device.secureStore);
vi.mock('expo-sqlite/kv-store', () => ({ default: device.prefs }));
vi.mock('expo-sqlite', () => device.expoSqlite);
vi.mock('@/data/encryptedStorage', () => ({ encryptedStorage: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }));
vi.mock('@/integrations/healthConnect', () => ({
  healthStatus: async () => health.status,
  requestSteps: async () => ((health.status = health.grant ? 'connected' : 'not-granted'), health.grant),
  readSteps: async (days: number) => (health.asked.push(days), health.groups),
}));

const TODAY = dateKey();
type Repo = typeof import('@/features/fitness/repo');
type Local = typeof import('@/data/local');
let repo: Repo;
let local: Local;

const fitness: Omit<FitnessProfile, 'id' | 'start_weight_kg' | 'calorie_target' | 'protein_target_g' | 'setup_completed_at'> = {
  height_cm: 175, target_weight_kg: 72, goals: ['build_muscle'], fitness_level: 'beginner', workout_location: 'home', equipment: ['dumbbells'], dumbbell_weights_kg: [5, 7.5, 10],
  workout_space: 'standard', preferred_minutes: 40, workout_days: [0, 1, 2, 3, 4, 5, 6], training_mode: 'home', split: 'auto', diet_preferences: [], daily_step_target: 8000,
  unit_system: 'metric', sex: null, activity_level: 'light', health_flags: [], ability: {},
};
const setup = (over = {}, limitations: { body_area: string; description: null; severity: 'mild'; avoid_tags: string[] }[] = []) =>
  repo.completeSetup({ profile: { date_of_birth: '1995-05-05', country: 'India' }, fitness: { ...fitness, ...over }, weightKg: 80, limitations });
const workouts = () => local.readCached<Workout>('workouts');
const items = async (id: string) => (await local.readCached<WorkoutExercise>('workout_exercises')).filter((i) => i.workout_id === id).sort((a, b) => a.order_index - b.order_index);
const sets = () => local.readCached<WorkoutSet>('workout_sets');
const extra = (over = {}) => repo.startWorkout({ focus: 'full_a', mode: 'home', minutes: 40, ...over });
const done = { reps: 10, weight_kg: 10, duration_seconds: null };

beforeEach(async () => {
  factoryReset();
  Object.assign(health, { status: 'connected', grant: true, groups: [], asked: [] });
  setOnline(false); // everything here must work without internet
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://testproject.supabase.co');
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'k');
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Network request failed')));
  repo = await import('@/features/fitness/repo');
  local = await import('@/data/local');
  const { useAuth } = await import('@/stores/authStore');
  useAuth.setState({ status: 'signed-in', session: { user: { id: 'user-1' } } as never });
});
afterEach(() => {
  killApp();
  vi.useRealTimers();
  vi.resetModules();
});

describe('setup and plan, offline', () => {
  it('saves the profile, first weight and limitations, then plans a week once', async () => {
    await setup({}, [{ body_area: 'knee', description: null, severity: 'mild', avoid_tags: ['knee'] }]);
    await Promise.all([repo.ensurePlan(), repo.ensurePlan()]); // opening two screens at once
    expect(await local.readCached('fitness_profiles')).toMatchObject([{ start_weight_kg: 80, target_weight_kg: 72 }]);
    expect(await local.readCached('body_metrics')).toMatchObject([{ measured_on: TODAY, weight_kg: 80 }]);
    const w = await workouts();
    expect(new Set(w.map((x) => x.planned_for)).size).toBe(w.length);
    expect(w).toHaveLength(7);
  });

  it('re-plans when workout days change and keeps completed sessions', async () => {
    await setup();
    await repo.ensurePlan();
    const id = await repo.startWorkout({ workoutId: (await workouts()).find((w) => w.planned_for === TODAY)!.id, focus: 'full_a', mode: 'home', minutes: 40 });
    await repo.finishWorkout(id);
    const only = weekday(addDays(TODAY, 2));
    await repo.saveFitness({ workout_days: [only] });
    const w = await workouts();
    expect(w.find((x) => x.id === id)!.status).toBe('completed');
    expect(w.filter((x) => x.status === 'planned').map((x) => weekday(x.planned_for!))).toEqual([only]);
  });

  it('measures a new target from the current weight', async () => {
    await setup();
    await repo.logBody(TODAY, { weight_kg: 78 });
    await repo.saveFitness({ target_weight_kg: 70 });
    expect(await local.readCached('fitness_profiles')).toMatchObject([{ start_weight_kg: 78, target_weight_kg: 70 }]);
    expect(await local.readCached('body_metrics')).toHaveLength(1); // same day corrected, not duplicated
  });
});

describe('a whole workout, offline', () => {
  it('starts, logs, swaps, pauses, finishes and keeps the history', async () => {
    await setup();
    const id = await extra();
    expect(await extra()).toBe(id); // a double tap does not start two
    const [first, second, third] = await items(id);
    for (let i = 0; i < first!.target_sets!; i++) await repo.logSet(first!, done);
    expect((await items(id))[0]!.status).toBe('done');
    await repo.undoSet(first!);
    expect((await items(id))[0]!.status).toBe('pending');
    await repo.logSet(first!, done);

    const { exerciseById } = await import('@/features/fitness/domain/exercises');
    const { planContext, substitutes } = await import('@/features/fitness/domain/planner');
    const context = planContext((await local.readCached<FitnessProfile>('fitness_profiles'))[0]!, []);
    const swap = substitutes(exerciseById.get(second!.exercise_id)!, context, new Set())[0]!;
    await repo.replaceExercise(second!, swap, 'home');
    const now = await items(id);
    expect(now.find((i) => i.id === second!.id)).toMatchObject({ status: 'replaced', replaced_by_exercise_id: swap.id });
    expect(now.some((i) => i.exercise_id === swap.id && i.status === 'pending')).toBe(true);
    await repo.skipExercise(third!);

    await repo.setPaused(id, true);
    await repo.setPaused(id, false);
    await repo.finishWorkout(id);
    expect((await workouts()).find((w) => w.id === id)).toMatchObject({ status: 'completed', paused_at: null });
    expect((await items(id)).filter((i) => i.status === 'pending')).toEqual([]);
    expect((await sets()).map((s) => s.set_number).sort()).toEqual(Array.from({ length: first!.target_sets! }, (_, i) => i + 1));
    await expect(repo.logSet(first!, done)).rejects.toThrow('not running');
    // Everything waits in the upload queue.
    expect(device.outbox().length).toBeGreaterThan(10);
  });

  it('counts paused time once, also when finishing while paused', async () => {
    await setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    const id = await extra();
    vi.setSystemTime(start + 600_000);
    await repo.setPaused(id, true);
    vi.setSystemTime(start + 900_000);
    await repo.finishWorkout(id);
    const { elapsedSeconds } = await import('@/features/fitness/domain/session');
    expect(elapsedSeconds((await workouts()).find((w) => w.id === id)!, 0)).toBe(600);
  });

  it('survives the app being closed mid-workout', async () => {
    await setup();
    const id = await extra();
    await repo.logSet((await items(id))[0]!, done);
    killApp();
    vi.resetModules();
    local = await import('@/data/local');
    expect((await workouts()).find((w) => w.id === id)!.status).toBe('in_progress');
    expect(await sets()).toHaveLength(1);
  });

  it('returns a discarded planned workout to the plan and removes an extra one', async () => {
    await setup();
    await repo.ensurePlan();
    const planned = (await workouts()).find((w) => w.planned_for === TODAY)!;
    await repo.startWorkout({ workoutId: planned.id, focus: 'full_a', mode: 'home', minutes: 40 });
    await repo.logSet((await items(planned.id))[0]!, done);
    await repo.discardWorkout(planned.id);
    expect((await workouts()).find((w) => w.id === planned.id)).toMatchObject({ status: 'planned', started_at: null });
    expect(await sets()).toEqual([]);
    const id = await extra();
    await repo.discardWorkout(id);
    expect((await workouts()).some((w) => w.id === id)).toBe(false);
  });

  it('blocks an exercise when an injury is recorded mid-workout', async () => {
    await setup();
    const id = await extra();
    const squat = (await items(id))[0]!;
    await repo.addLimitation({ body_area: 'knee', description: null, severity: 'mild', avoid_tags: [] });
    await expect(repo.logSet(squat, done)).rejects.toThrow('conflicts');
    const { exerciseBySlug } = await import('@/features/fitness/domain/exercises');
    await expect(repo.replaceExercise(squat, exerciseBySlug.get('wall_sit') as Exercise, 'home')).rejects.toThrow('limitations');
  });
});

describe('steps from Health Connect', () => {
  const group = (date: string, COUNT_TOTAL: number, dataOrigins = ['com.sec.android.app.shealth']): StepGroup => ({ startTime: `${date}T00:00:00`, result: { COUNT_TOTAL, dataOrigins } });
  const load = async () => (await import('@/features/fitness/stepsStore')).useSteps;

  it('stores real totals once per day and only when they changed', async () => {
    health.groups = [group(addDays(TODAY, -1), 0, []), group(TODAY, 4200)];
    const useSteps = await load();
    await useSteps.getState().refresh();
    await useSteps.getState().refresh();
    expect(await local.readCached('daily_activity')).toMatchObject([{ activity_date: TODAY, steps: 4200, source: 'health_connect' }]);
    expect(device.outbox()).toHaveLength(1);
    expect(health.asked).toEqual([28, 7]);
    health.groups = [group(TODAY, 5000)];
    await useSteps.getState().refresh();
    expect(await local.readCached('daily_activity')).toMatchObject([{ steps: 5000 }]);
    expect(useSteps.getState().lastSync).not.toBeNull();
  });

  it('writes nothing and claims no sync when permission is denied', async () => {
    Object.assign(health, { status: 'not-granted', grant: false, groups: [group(TODAY, 4200)] });
    const useSteps = await load();
    await useSteps.getState().connect();
    expect(useSteps.getState()).toMatchObject({ status: 'not-granted', declined: true, lastSync: null });
    expect(await local.readCached('daily_activity')).toEqual([]);
  });
});

describe('food', () => {
  it('keeps the logged values when the saved food is deleted', async () => {
    await repo.saveCustomFood({ name: 'Bar', serving: '1 bar', kcal: 200, protein_g: 20, value_source: 'label' });
    const [bar] = await local.readCached<{ id: string }>('custom_foods');
    await repo.logFood({ ...(bar as never as Parameters<Repo['logFood']>[0]), eaten_on: TODAY, meal: 'snack', quantity: 2 });
    await repo.deleteCustomFood(bar!.id);
    expect(await local.readCached('custom_foods')).toEqual([]);
    expect(await local.readCached('food_logs')).toMatchObject([{ name: 'Bar', kcal: 200, quantity: 2, value_source: 'label' }]);
  });
});

describe('adaptive training, offline', () => {
  it('starts nothing before the health questions are answered, and nothing hard before clearance', async () => {
    await setup({ health_flags: null });
    await expect(extra()).rejects.toThrow('health questions');
    await repo.saveFitness({ health_flags: ['symptoms'] });
    await expect(extra()).rejects.toThrow('No safe exercise');
    await repo.saveFitness({ health_flags: ['condition'] });
    const id = await extra();
    expect((await workouts()).find((w) => w.id === id)).toMatchObject({ focus: 'recovery' });
  });

  it('stores what was asked for, the time plan and how you felt', async () => {
    await setup({ preferred_minutes: 60 });
    const id = await extra({ minutes: 60, tired: true });
    const w = (await workouts()).find((x) => x.id === id)!;
    expect(w).toMatchObject({ requested_minutes: 60, readiness: 'tired' });
    expect(w.plan_breakdown).toMatchObject({ warm: 360, cool: 240 });
    expect(Object.keys(w.plan_breakdown!).sort()).toEqual(['cardio', 'change', 'cool', 'rest', 'setup', 'warm', 'work']);
  });

  it('plans the real length of each workout, and again when your days or health answers change', async () => {
    await setup({ preferred_minutes: 60 });
    await repo.ensurePlan();
    const before = (await workouts()).filter((w) => w.status === 'planned');
    expect(before.filter((w) => w.focus !== 'recovery')).toHaveLength(3);
    for (const w of before.filter((x) => x.focus !== 'recovery')) expect(w.est_minutes).toSatisfy((m: number) => m >= 57 && m <= 65);
    await repo.saveFitness({ health_flags: ['condition'] });
    expect((await workouts()).filter((w) => w.status === 'planned').every((w) => w.focus === 'recovery')).toBe(true);
  });

  it('keeps effort answers, and leaves out an exercise that hurt until you say it is fine', async () => {
    await setup();
    const id = await extra();
    const [first, second] = await items(id);
    await repo.logSet(first!, done);
    await repo.rateExercise(first!, { reps_left: 3 });
    await repo.reportPain(first!);
    await repo.reportPain(second!); // before any set
    const [a, b] = await items(id);
    expect(a).toMatchObject({ reps_left: 3, feedback: ['pain'], status: 'done' });
    expect(b).toMatchObject({ feedback: ['pain'], status: 'skipped' });
    await repo.discardWorkout(id); // throwing the workout away does not forget the pain
    expect((await items(await extra())).map((i) => i.exercise_id)).not.toContain(first!.exercise_id);
    await repo.discardWorkout((await workouts()).find((w) => w.status === 'in_progress')!.id);
    await repo.resolvePain(first!.exercise_id);
    expect((await items(await extra())).map((i) => i.exercise_id)).toContain(first!.exercise_id);
  });

  it('keeps the meaning of old sets when you change how you write weights down', async () => {
    await setup({ dumbbell_basis: 'each' });
    const id = await extra();
    const press = (await items(id)).find((i) => i.exercise_id === exerciseBySlug.get('dumbbell_floor_press')!.id)!;
    await repo.logSet(press, done);
    await repo.finishWorkout(id);
    await repo.saveFitness({ dumbbell_basis: 'total' });
    expect(await sets()).toMatchObject([{ weight_kg: 10, weight_basis: 'each' }]);
    const next = await extra();
    const again = (await items(next)).find((i) => i.exercise_id === press.exercise_id)!;
    await repo.logSet(again, { ...done, weight_kg: 20 });
    expect((await sets()).map((s) => s.weight_basis).sort()).toEqual(['each', 'total']);
  });

  it('lets a movement back in only together with the day it was allowed', async () => {
    await setup({}, [{ body_area: 'knee', description: null, severity: 'mild', avoid_tags: ['knee', 'impact'] }]);
    const [l] = await local.readCached<{ id: string }>('physical_limitations');
    await repo.clearMovements(l!.id, ['knee']);
    expect(await local.readCached('physical_limitations')).toMatchObject([{ active: true, cleared_tags: ['knee'], cleared_on: TODAY }]);
    await repo.clearMovements(l!.id, []);
    expect(await local.readCached('physical_limitations')).toMatchObject([{ cleared_tags: [], cleared_on: null }]);
  });

  it('remembers an accepted or declined calorie change', async () => {
    await setup();
    await repo.reviewCalories(-100);
    await repo.reviewCalories(0);
    expect(await local.readCached('fitness_profiles')).toMatchObject([{ calorie_adjustment: -100, calorie_reviewed_on: TODAY }]);
  });
});
