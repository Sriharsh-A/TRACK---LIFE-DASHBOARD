import { newId, readCached, readMeta, writeChanges, writeMeta, type Change } from '@/data/local';
import { stableId } from '@/lib/stableId';
import { useAuth } from '@/stores/authStore';
import { trainingLog, type TrainingLog } from './domain/adapt';
import { weightPoints } from './domain/body';
import { dateKey } from './domain/dates';
import { exerciseById, type Exercise } from './domain/exercises';
import { avoidedTags } from './domain/limitations';
import { allowed, buildWorkout, FOCUS_LABEL, planContext, planSignature, prescribe, schedule, type PlannedExercise, type PlanContext } from './domain/planner';
import { performanceHistory } from './domain/session';
import type { BodyMetric, CustomFood, Feedback, FitnessProfile, Focus, FoodLog, Limitation, Profile, TrainingMode, Workout, WorkoutExercise, WorkoutSet } from './domain/types';

/** Every change to fitness data. Saved on the phone first, uploaded later. */

function userId(): string {
  const id = useAuth.getState().session?.user.id;
  if (!id) throw new Error('You are signed out. Sign in to save.');
  return id;
}

// One plan or session change at a time: a double tap must not create two workouts.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}
const first = async <T>(table: string) => (await readCached<T>(table))[0] ?? null;

// ------------------------------------------------------------------ profile
export interface SetupInput {
  profile: Pick<Profile, 'date_of_birth' | 'country'>;
  fitness: Omit<FitnessProfile, 'id' | 'start_weight_kg' | 'calorie_target' | 'protein_target_g' | 'setup_completed_at'>;
  weightKg: number;
  limitations: Omit<Limitation, 'id' | 'active'>[];
}
type NewLimitation = Omit<Limitation, 'id' | 'active' | 'cleared_tags' | 'cleared_on'>;

/** Finish onboarding: everything is saved together. */
export function completeSetup(input: SetupInput): Promise<void> {
  return serial(async () => {
    const uid = userId();
    const [profile, fitness] = [await first<Profile>('profiles'), await first<FitnessProfile>('fitness_profiles')];
    const today = dateKey();
    await writeChanges([
      { table: 'profiles', id: profile?.id ?? stableId(uid, 'profile'), op: 'insert', values: { ...input.profile } },
      {
        table: 'fitness_profiles', id: fitness?.id ?? stableId(uid, 'fitness_profile'), op: 'insert',
        values: { ...input.fitness, start_weight_kg: input.weightKg, setup_completed_at: new Date().toISOString() },
      },
      { table: 'body_metrics', id: stableId(uid, 'body', today), op: 'insert', values: { measured_on: today, weight_kg: input.weightKg, deleted_at: null } },
      ...input.limitations.map((l): Change => ({ table: 'physical_limitations', id: newId(), op: 'insert', values: { ...l, active: true } })),
    ]);
  });
}

export async function saveProfile(patch: Partial<Omit<Profile, 'id'>>): Promise<void> {
  const row = await first<Profile>('profiles');
  await writeChanges([{ table: 'profiles', id: row?.id ?? stableId(userId(), 'profile'), op: 'insert', values: patch }]);
}

const SCHEDULE_KEYS = ['workout_days', 'split', 'training_mode', 'fitness_level', 'ability', 'health_flags', 'health_cleared_on', 'preferred_minutes'] as const;

/** Save profile changes. A new target starts from today's weight; a new schedule re-plans the coming days. */
export async function saveFitness(patch: Partial<Omit<FitnessProfile, 'id'>>): Promise<void> {
  const row = await first<FitnessProfile>('fitness_profiles');
  if (!row) throw new Error('Set up your fitness profile first.');
  const values = { ...patch };
  if ('target_weight_kg' in patch && patch.target_weight_kg !== row.target_weight_kg) {
    values.start_weight_kg = weightPoints(await readCached<BodyMetric>('body_metrics')).pop()?.kg ?? null;
  }
  const changes: Change[] = [{ table: 'fitness_profiles', id: row.id, op: 'update', values }];
  // Sets keep the meaning they were logged with, also when you log differently from now on.
  if ('dumbbell_basis' in patch && row.dumbbell_basis && patch.dumbbell_basis !== row.dumbbell_basis) {
    const unmarked = (await readCached<WorkoutSet>('workout_sets')).filter((s) => s.weight_kg !== null && !s.weight_basis);
    changes.push(...unmarked.map((s): Change => ({ table: 'workout_sets', id: s.id, op: 'update', values: { weight_basis: row.dumbbell_basis } })));
  }
  await writeChanges(changes);
  if (SCHEDULE_KEYS.some((k) => k in patch && JSON.stringify(patch[k]) !== JSON.stringify(row[k]))) await replan();
}

export const addLimitation = (l: NewLimitation) =>
  writeChanges([{ table: 'physical_limitations', id: newId(), op: 'insert', values: { ...l, active: true } }]);
/** Healed: kept in your history, no longer applied. */
export const endLimitation = (id: string) => writeChanges([{ table: 'physical_limitations', id, op: 'update', values: { active: false } }]);
/** Allow single movements again. Only call this after you confirmed that a professional cleared them. */
export const clearMovements = (id: string, tags: string[]) =>
  writeChanges([{ table: 'physical_limitations', id, op: 'update', values: { cleared_tags: tags, cleared_on: tags.length ? dateKey() : null } }]);

/** The exercise that hurt may be planned again, starting lighter. */
export function resolvePain(exerciseId: string): Promise<void> {
  return serial(async () => {
    const pain_resolved_at = new Date().toISOString();
    const items = (await readCached<WorkoutExercise>('workout_exercises')).filter((i) => i.exercise_id === exerciseId && i.feedback?.includes('pain') && !i.pain_resolved_at);
    await writeChanges(items.map((i): Change => ({ table: 'workout_exercises', id: i.id, op: 'update', values: { pain_resolved_at } })));
  });
}

// ------------------------------------------------------------------ plan
interface Loaded {
  fitness: FitnessProfile;
  limitations: Limitation[];
  workouts: Workout[];
  items: WorkoutExercise[];
  sets: WorkoutSet[];
}
async function load(): Promise<Loaded> {
  const fitness = await first<FitnessProfile>('fitness_profiles');
  if (!fitness?.setup_completed_at) throw new Error('Set up your fitness profile first.');
  return {
    fitness,
    limitations: await readCached('physical_limitations'),
    workouts: await readCached('workouts'),
    items: await readCached('workout_exercises'),
    sets: await readCached('workout_sets'),
  };
}

const logOf = (d: Loaded, today: string): TrainingLog => trainingLog(d.fitness, d.workouts, d.items, d.sets, today);
const historyOf = (d: Loaded) => performanceHistory(d.workouts, d.items, d.sets, d.fitness.dumbbell_basis);

const SIGNATURE = 'fitness_plan';
/** Fill the coming days. When your level, days or equipment changed the week, plan it again first. */
async function fillPlan(today: string, fresh = false): Promise<void> {
  const data = await load();
  const context = planContext(data.fitness, data.limitations, {}, logOf(data, today));
  const signature = planSignature(context);
  const upcoming = fresh || (await readMeta(SIGNATURE)) !== signature ? data.workouts.filter((w) => w.status === 'planned' && (w.planned_for ?? '') >= today) : [];
  const dropped = new Set(upcoming.map((w) => w.id));
  const deleted_at = new Date().toISOString();
  const history = historyOf(data);
  const requested = data.fitness.preferred_minutes ?? 30;
  await writeChanges([
    ...upcoming.map((w): Change => ({ table: 'workouts', id: w.id, op: 'update', values: { deleted_at } })),
    ...schedule(today, context, data.workouts.filter((w) => !dropped.has(w.id))).map(({ date, focus }): Change => ({
      table: 'workouts', id: newId(), op: 'insert',
      values: {
        title: FOCUS_LABEL[focus], source: 'generated', planned_for: date, status: 'planned', focus, mode: data.fitness.training_mode,
        est_minutes: Math.max(1, buildWorkout(focus, context, history, today, true).minutes), requested_minutes: requested, paused_seconds: 0,
      },
    })),
  ]);
  await writeMeta(SIGNATURE, signature);
}

/**
 * Keep the next 7 days planned. Only the day and focus are stored: exercises are worked out from
 * your current limitations, equipment and history when you open or start the workout.
 */
export const ensurePlan = (today = dateKey()) => serial(() => fillPlan(today));

/** Drop upcoming planned sessions that have not started, and plan again. */
export const replan = (today = dateKey()) => serial(() => fillPlan(today, true));

// ------------------------------------------------------------------ session
export interface StartInput {
  /** A planned workout, or leave out for an extra one. */
  workoutId?: string;
  focus: Focus;
  mode: TrainingMode;
  minutes: number;
  /** You feel tired today: a lighter version. */
  tired?: boolean;
}

function itemValues(workoutId: string, i: PlannedExercise, order: number) {
  return {
    workout_id: workoutId, exercise_id: i.exercise.id, order_index: order, target_sets: i.sets, target_reps: i.reps, target_rest_seconds: i.rest,
    target_weight_kg: i.weight, note: i.note, status: 'pending', replaced_by_exercise_id: null, progression: i.method ?? null, pair: i.pair ?? null,
  };
}

/** Start training. Returns the workout already running if there is one. */
export function startWorkout(input: StartInput): Promise<string> {
  return serial(async () => {
    const data = await load();
    const running = data.workouts.find((w) => w.status === 'in_progress');
    if (running) return running.id;
    const today = dateKey();
    const planned = data.workouts.find((w) => w.id === input.workoutId && w.status === 'planned');
    if (!data.fitness.health_flags) throw new Error('Answer the short health questions first. You find them in your fitness profile.');
    const plan = buildWorkout(input.focus, planContext(data.fitness, data.limitations, input, logOf(data, today)), historyOf(data), today);
    if (!plan.items.length) throw new Error('No safe exercise fits these settings. Try another workout or check your limitations.');
    const id = planned?.id ?? newId();
    const values = {
      title: plan.title, focus: plan.focus, mode: input.mode, planned_for: today, status: 'in_progress', started_at: new Date().toISOString(),
      completed_at: null, paused_at: null, paused_seconds: 0, est_minutes: plan.minutes, requested_minutes: input.minutes,
      plan_breakdown: plan.estimate, readiness: input.tired ? 'tired' : null, ...(planned ? {} : { source: 'custom' }),
    };
    await writeChanges([
      { table: 'workouts', id, op: planned ? 'update' : 'insert', values },
      ...plan.items.map((i, n): Change => ({ table: 'workout_exercises', id: newId(), op: 'insert', values: itemValues(id, i, n) })),
    ]);
    return id;
  });
}

/** Weights arrive the way you log them; the row remembers which way that was. */
export function logSet(item: WorkoutExercise, set: Pick<WorkoutSet, 'reps' | 'weight_kg' | 'duration_seconds'>): Promise<void> {
  return serial(async () => {
    const [workout, limitations] = [(await readCached<Workout>('workouts')).find((w) => w.id === item.workout_id), await readCached<Limitation>('physical_limitations')];
    if (workout?.status !== 'in_progress') throw new Error('This workout is not running.');
    if (conflictsWith(item.exercise_id, limitations)) throw new Error('This exercise conflicts with your limitations. Swap it or skip it.');
    const basis = exerciseById.get(item.exercise_id)?.hands === 2 && set.weight_kg !== null ? ((await first<FitnessProfile>('fitness_profiles'))?.dumbbell_basis ?? null) : null;
    const done = (await readCached<WorkoutSet>('workout_sets')).filter((s) => s.workout_exercise_id === item.id).length;
    const changes: Change[] = [{ table: 'workout_sets', id: newId(), op: 'insert', values: { workout_exercise_id: item.id, set_number: done + 1, ...set, ...(basis ? { weight_basis: basis } : {}) } }];
    if (done + 1 >= (item.target_sets ?? 1)) changes.push({ table: 'workout_exercises', id: item.id, op: 'update', values: { status: 'done' } });
    await writeChanges(changes);
  });
}

/** Remove the last logged set, for example after a typing mistake. */
export function undoSet(item: WorkoutExercise): Promise<void> {
  return serial(async () => {
    const last = (await readCached<WorkoutSet>('workout_sets')).filter((s) => s.workout_exercise_id === item.id).sort((a, b) => b.set_number - a.set_number)[0];
    if (!last) return;
    await writeChanges([
      { table: 'workout_sets', id: last.id, op: 'update', values: { deleted_at: new Date().toISOString() } },
      { table: 'workout_exercises', id: item.id, op: 'update', values: { status: 'pending' } },
    ]);
  });
}

export const skipExercise = (item: WorkoutExercise) => writeChanges([{ table: 'workout_exercises', id: item.id, op: 'update', values: { status: 'skipped' } }]);

/** Your answer after an exercise: how many more you could have done, and anything that felt wrong. */
export const rateExercise = (item: WorkoutExercise, values: { reps_left?: number | null; feedback?: Feedback[] }) =>
  serial(() => writeChanges([{ table: 'workout_exercises', id: item.id, op: 'update', values: { ...values } }]));

/** It hurt: stop this exercise now. It is not planned again until you say it is fine. */
export function reportPain(item: WorkoutExercise): Promise<void> {
  return serial(async () => {
    const logged = (await readCached<WorkoutSet>('workout_sets')).some((s) => s.workout_exercise_id === item.id);
    const row = (await readCached<WorkoutExercise>('workout_exercises')).find((i) => i.id === item.id);
    const feedback: Feedback[] = [...new Set<Feedback>([...(row?.feedback ?? []), 'pain'])];
    await writeChanges([{ table: 'workout_exercises', id: item.id, op: 'update', values: { feedback, pain_resolved_at: null, status: logged ? 'done' : 'skipped' } }]);
  });
}

/** True when an exercise stresses something you now need to avoid. */
export function conflictsWith(exerciseId: string, limitations: Limitation[]): boolean {
  const avoid = avoidedTags(limitations);
  return !!exerciseById.get(exerciseId)?.stress.some((t) => avoid.has(t));
}

/** Swap an exercise. Sets already done stay recorded under the old one. */
export function replaceExercise(item: WorkoutExercise, next: Exercise, mode: TrainingMode): Promise<void> {
  return serial(async () => {
    const data = await load();
    const today = dateKey();
    const context: PlanContext = planContext(data.fitness, data.limitations, { mode }, logOf(data, today));
    if (!allowed(next, context)) throw new Error('That exercise does not fit your equipment or limitations.');
    const p = prescribe(next, context, historyOf(data).get(next.id) ?? [], today);
    const logged = data.sets.filter((s) => s.workout_exercise_id === item.id).length;
    const sets = Math.max(1, (item.target_sets ?? 3) - logged);
    await writeChanges([
      { table: 'workout_exercises', id: item.id, op: 'update', values: { status: 'replaced', replaced_by_exercise_id: next.id } },
      {
        table: 'workout_exercises', id: newId(), op: 'insert',
        values: itemValues(item.workout_id, { exercise: next, sets, reps: `${p.range[0]}-${p.range[1]}${next.timed ? 's' : ''}`, rest: item.target_rest_seconds ?? 60, weight: p.weight, note: p.note, method: p.method, pair: item.pair }, item.order_index),
      },
    ]);
  });
}

const pausedFor = (w: Workout, now: number) => (w.paused_at ? Math.max(0, Math.round((now - Date.parse(w.paused_at)) / 1000)) : 0);

export function setPaused(id: string, paused: boolean): Promise<void> {
  return serial(async () => {
    const w = (await readCached<Workout>('workouts')).find((x) => x.id === id);
    if (w?.status !== 'in_progress' || !!w.paused_at === paused) return;
    const now = Date.now();
    const values = paused ? { paused_at: new Date(now).toISOString() } : { paused_at: null, paused_seconds: w.paused_seconds + pausedFor(w, now) };
    await writeChanges([{ table: 'workouts', id, op: 'update', values }]);
  });
}

export function finishWorkout(id: string): Promise<void> {
  return serial(async () => {
    const w = (await readCached<Workout>('workouts')).find((x) => x.id === id);
    if (w?.status !== 'in_progress') return;
    // Never before the start, even if the phone clock was changed meanwhile.
    const now = Math.max(Date.now(), Date.parse(w.started_at ?? '') || 0);
    const open = (await readCached<WorkoutExercise>('workout_exercises')).filter((i) => i.workout_id === id && i.status === 'pending');
    const withSets = new Set((await readCached<WorkoutSet>('workout_sets')).map((s) => s.workout_exercise_id));
    await writeChanges([
      { table: 'workouts', id, op: 'update', values: { status: 'completed', completed_at: new Date(now).toISOString(), paused_at: null, paused_seconds: w.paused_seconds + pausedFor(w, now) } },
      ...open.map((i): Change => ({ table: 'workout_exercises', id: i.id, op: 'update', values: { status: withSets.has(i.id) ? 'done' : 'skipped' } })),
    ]);
  });
}

/** Leave without saving. A planned workout goes back to the plan; an extra one is removed. */
export function discardWorkout(id: string): Promise<void> {
  return serial(async () => {
    const w = (await readCached<Workout & { source?: string }>('workouts')).find((x) => x.id === id);
    if (w?.status !== 'in_progress') return;
    const deleted_at = new Date().toISOString();
    const items = (await readCached<WorkoutExercise>('workout_exercises')).filter((i) => i.workout_id === id);
    const ids = new Set(items.map((i) => i.id));
    const sets = (await readCached<WorkoutSet>('workout_sets')).filter((s) => ids.has(s.workout_exercise_id));
    await writeChanges([
      ...sets.map((s): Change => ({ table: 'workout_sets', id: s.id, op: 'update', values: { deleted_at } })),
      // An exercise that hurt is remembered, even when the workout is thrown away.
      ...items.map((i): Change => ({ table: 'workout_exercises', id: i.id, op: 'update', values: i.feedback?.includes('pain') ? { status: 'replaced' } : { deleted_at } })),
      { table: 'workouts', id, op: 'update', values: w.source === 'custom' ? { deleted_at } : { status: 'planned', started_at: null, paused_at: null, paused_seconds: 0 } },
    ]);
  });
}

export const skipWorkout = (id: string) => writeChanges([{ table: 'workouts', id, op: 'update', values: { status: 'skipped' } }]);

// ------------------------------------------------------------------ body and food
export type Measurements = Partial<Omit<BodyMetric, 'id' | 'measured_on'>>;
/** One entry per day: logging again the same day corrects it. */
export const logBody = (date: string, values: Measurements) =>
  writeChanges([{ table: 'body_metrics', id: stableId(userId(), 'body', date), op: 'insert', values: { ...values, measured_on: date, deleted_at: null } }]);

const remove = (table: string, id: string) => writeChanges([{ table, id, op: 'update', values: { deleted_at: new Date().toISOString() } }]);
/** Clears the values too, so logging that day again starts empty. */
export const deleteBody = (id: string) =>
  writeChanges([{
    table: 'body_metrics', id, op: 'update',
    values: { weight_kg: null, waist_cm: null, chest_cm: null, hips_cm: null, arm_cm: null, thigh_cm: null, deleted_at: new Date().toISOString() },
  }]);

export const logFood = (food: Omit<FoodLog, 'id'>) => {
  const { eaten_on, meal, name, serving, quantity, kcal, protein_g, value_source } = food;
  return writeChanges([{ table: 'food_logs', id: newId(), op: 'insert', values: { eaten_on, meal, name, serving, quantity, kcal, protein_g, value_source } }]);
};
export const deleteFoodLog = (id: string) => remove('food_logs', id);
export const saveCustomFood = (food: Omit<CustomFood, 'id'>) => writeChanges([{ table: 'custom_foods', id: newId(), op: 'insert', values: { ...food } }]);
export const deleteCustomFood = (id: string) => remove('custom_foods', id);

// ------------------------------------------------------------------ calorie suggestion
/** Accept or decline a suggested change. Either way it is not asked again for three weeks. */
export async function reviewCalories(delta: number): Promise<void> {
  const row = await first<FitnessProfile>('fitness_profiles');
  if (!row) return;
  await writeChanges([{ table: 'fitness_profiles', id: row.id, op: 'update', values: { calorie_adjustment: (row.calorie_adjustment ?? 0) + delta, calorie_reviewed_on: dateKey() } }]);
}
