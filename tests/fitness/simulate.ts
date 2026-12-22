import { trainingLog, type TrainingState } from '@/features/fitness/domain/adapt';
import { addDays } from '@/features/fitness/domain/dates';
import { totalSeconds } from '@/features/fitness/domain/duration';
import { buildWorkout, planContext, schedule, type PlannedWorkout } from '@/features/fitness/domain/planner';
import { parseTarget, performanceHistory } from '@/features/fitness/domain/session';
import type { FitnessProfile, Limitation, Workout, WorkoutExercise, WorkoutSet } from '@/features/fitness/domain/types';

/** An invented person. Nothing here describes anyone real. */
export const person = (over: Partial<FitnessProfile> = {}): FitnessProfile => ({
  id: 'p', height_cm: 172, target_weight_kg: 80, start_weight_kg: 95, goals: ['lose_fat'], fitness_level: 'beginner', workout_location: 'home',
  equipment: ['dumbbells', 'barbell'], dumbbell_weights_kg: [], dumbbell_handle_kg: 1.5, barbell_kg: 6, dumbbell_count: 2,
  plates: [{ kg: 1.25, count: 4 }, { kg: 2.5, count: 4 }, { kg: 5, count: 4 }], workout_space: 'standard', preferred_minutes: 60, workout_days: [1, 3, 5],
  training_mode: 'home', split: 'auto', diet_preferences: [], daily_step_target: 8000, unit_system: 'metric', sex: 'male', activity_level: 'light',
  calorie_target: null, protein_target_g: null, setup_completed_at: 'x', health_flags: [], ability: {}, ...over,
});

export interface Logged {
  workouts: Workout[];
  items: WorkoutExercise[];
  sets: WorkoutSet[];
}
export const empty = (): Logged => ({ workouts: [], items: [], sets: [] });
/** How a set goes: reps (or seconds) done, given the target. */
export type Style = { reps?: (low: number, high: number) => number; repsLeft?: number | null; pace?: number; share?: number; firstWeight?: number };

/** Do a planned session and record it the way the app does. */
export function perform(log: Logged, plan: PlannedWorkout, date: string, style: Style = {}): void {
  const id = `w${log.workouts.length}`;
  const start = Date.parse(`${date}T06:00:00Z`);
  const minutes = (totalSeconds(plan.estimate) - plan.estimate.cardio) * (style.pace ?? 1) + plan.estimate.cardio;
  log.workouts.push({
    id, title: plan.title, focus: plan.focus, mode: plan.mode, planned_for: date, status: 'completed', started_at: new Date(start).toISOString(),
    completed_at: new Date(start + minutes * 1000).toISOString(), paused_at: null, paused_seconds: 0, est_minutes: plan.minutes, plan_breakdown: plan.estimate,
  });
  plan.items.forEach((x, n) => {
    const item = `${id}-${n}`;
    const target = parseTarget(x.reps)!;
    const sets = Math.max(1, Math.round(x.sets * (style.share ?? 1)));
    log.items.push({
      id: item, workout_id: id, exercise_id: x.exercise.id, order_index: n, target_sets: x.sets, target_reps: x.reps, target_rest_seconds: x.rest, target_weight_kg: x.weight,
      note: x.note, status: 'done', replaced_by_exercise_id: null, reps_left: style.repsLeft ?? null, feedback: [], progression: x.method ?? null, pair: x.pair ?? null,
    });
    for (let s = 1; s <= sets; s++) {
      const value = (style.reps ?? ((low, high) => Math.round((low + high) / 2)))(target.low, target.high);
      log.sets.push({ id: `${item}-${s}`, workout_exercise_id: item, set_number: s, reps: target.timed ? null : value, duration_seconds: target.timed ? value : null, weight_kg: x.exercise.loaded ? (x.weight ?? style.firstWeight ?? 9) : null });
    }
  });
}

export interface Week {
  plans: { date: string; plan: PlannedWorkout }[];
  state: TrainingState;
}
/** Live through whole weeks: plan each day from what was logged so far, then do it. */
export function live(p: FitnessProfile, log: Logged, from: string, weeks: number, style: Style | ((week: number) => Style) = {}, limitations: Limitation[] = []): Week[] {
  return Array.from({ length: weeks }, (_, week) => {
    const plans: Week['plans'] = [];
    let state!: TrainingState;
    for (let d = 0; d < 7; d++) {
      const date = addDays(from, week * 7 + d);
      const training = trainingLog(p, log.workouts, log.items, log.sets, date);
      state = training.state;
      const c = planContext(p, limitations, {}, training);
      const next = schedule(date, c, log.workouts, 1)[0];
      if (!next || next.focus === 'recovery') continue;
      const plan = buildWorkout(next.focus, c, performanceHistory(log.workouts, log.items, log.sets), date);
      plans.push({ date, plan });
      if (plan.items.length) perform(log, plan, date, typeof style === 'function' ? style(week) : style);
    }
    return { plans, state };
  });
}
export const setsIn = (plan: PlannedWorkout) => plan.items.filter((i) => i.exercise.pattern !== 'cardio' && i.exercise.pattern !== 'mobility').reduce((t, i) => t + i.sets, 0);
