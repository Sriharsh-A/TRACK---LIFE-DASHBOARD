import { addDays, dateKey, daysBetween } from './dates';
import { timingFactor } from './duration';
import { exerciseById } from './exercises';
import { toEach } from './loads';
import { parseTarget } from './session';
import type { FitnessProfile, Level, Workout, WorkoutExercise, WorkoutSet } from './types';

/**
 * Where you are now, worked out again from your logged sessions every time.
 * Nine steps: 0–2 beginner, 3–5 intermediate, 6–8 advanced. Your first answer only picks the start.
 * Weeks that pass never move you up. Good sessions do; hard ones and long breaks move you down.
 */
export interface TrainingState {
  step: number;
  level: Level;
  /** 0 = settling in, 1 = building up, 2 = full amount for this level. */
  stage: 0 | 1 | 2;
  /** Hard sessions a week at most, given your level and what you really manage. */
  hardDays: number;
  /** Good sessions since the last change, and how many the next step takes. null = top step. */
  good: number;
  needed: number | null;
  /** Days since the last strength session. null = none yet. */
  gap: number | null;
  /** 2 to 4 weeks off: repeat the last weights with fewer sets. */
  returning: boolean;
  /** The last session was too much: a lighter one next. */
  lighter: boolean;
  reason: string;
}
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
/** Per step. Days follow ACSM 2009 by level; everything else here is an engineering assumption. */
const GOOD_NEEDED = [4, 6, 60, 8, 12, 240, 8, 12];
const HARD_DAYS = [3, 3, 4, 4, 4, 4, 4, 5, 5];
export const REPEAT_AFTER = 14;
export const RESTART_AFTER = 28;
const LONG_BREAK = 84;

/** What one finished session says about you. */
export type Verdict = 'good' | 'mixed' | 'hard';

const strength = (i: WorkoutExercise) => {
  const p = exerciseById.get(i.exercise_id)?.pattern;
  return p !== undefined && p !== 'cardio' && p !== 'mobility';
};
/** Estimated single-rep strength per dumbbell, only to compare a set with an earlier one. */
const effortOf = (s: WorkoutSet, exerciseId: string, basis: Basis) => toEach(s.weight_kg ?? 0, exerciseById.get(exerciseId), s.weight_basis ?? basis) * (1 + (s.reps ?? 0) / 30);

interface Session {
  date: string;
  verdict: Verdict;
}

type Basis = FitnessProfile['dumbbell_basis'];
function sessions(workouts: Workout[], items: WorkoutExercise[], sets: WorkoutSet[], basis: Basis): Session[] {
  const setsOf = new Map<string, WorkoutSet[]>();
  for (const s of sets) setsOf.set(s.workout_exercise_id, [...(setsOf.get(s.workout_exercise_id) ?? []), s]);
  const itemsOf = new Map<string, WorkoutExercise[]>();
  for (const i of items) if (strength(i)) itemsOf.set(i.workout_id, [...(itemsOf.get(i.workout_id) ?? []), i]);
  const best = new Map<string, { date: string; value: number }>();
  const out: Session[] = [];
  for (const w of [...workouts].filter((x) => x.status === 'completed' && x.completed_at).sort((a, b) => a.completed_at!.localeCompare(b.completed_at!))) {
    const mine = itemsOf.get(w.id) ?? [];
    const done = mine.flatMap((i) => (setsOf.get(i.id) ?? []).map((s) => ({ s, i })));
    if (!done.length) continue;
    const date = dateKey(new Date(w.completed_at!));
    const planned = mine.filter((i) => i.status !== 'replaced').reduce((t, i) => t + (i.target_sets ?? 1), 0);
    const hit = done.filter(({ s, i }) => {
      const target = parseTarget(i.target_reps);
      return !target || (target.timed ? (s.duration_seconds ?? 0) : (s.reps ?? 0)) >= target.low;
    }).length / done.length;
    const trained = mine.filter((i) => setsOf.has(i.id));
    const strained = trained.filter((i) => i.reps_left === 0 || i.feedback?.length).length;
    let drops = 0;
    for (const i of trained) {
      const value = Math.max(...setsOf.get(i.id)!.map((s) => effortOf(s, i.exercise_id, basis)));
      const before = best.get(i.exercise_id);
      if (value > 0 && before && daysBetween(before.date, date) <= RESTART_AFTER && value < before.value * 0.9) drops++;
      if (value > 0) best.set(i.exercise_id, { date, value });
    }
    const hard = hit < 0.6 || (strained >= 2 && strained / trained.length >= 1 / 3) || drops >= 2;
    const good = done.length / Math.max(1, planned) >= 0.8 && hit >= 0.8 && w.readiness !== 'tired';
    out.push({ date, verdict: hard ? (w.readiness === 'tired' ? 'mixed' : 'hard') : good ? 'good' : 'mixed' });
  }
  return out;
}

function startStep(level: Level | null, last: NonNullable<FitnessProfile['ability']>['last_trained']): number {
  const base = LEVELS.indexOf(level ?? 'beginner') * 3;
  if (last === 'weeks') return Math.max(0, base - 1);
  if (last === 'months') return Math.max(0, base - 2);
  if (last === 'longer' || last === 'never') return Math.max(0, base - 4);
  return base;
}

const startOfLevel = (step: number) => Math.floor(step / 3) * 3;
function afterBreak(step: number, gap: number): number {
  return gap > LONG_BREAK ? Math.max(0, startOfLevel(step) - 3) : gap > RESTART_AFTER ? startOfLevel(step) : step;
}

export function trainingState(p: Pick<FitnessProfile, 'fitness_level' | 'ability' | 'dumbbell_basis'>, workouts: Workout[], items: WorkoutExercise[], sets: WorkoutSet[], today: string): TrainingState {
  const list = sessions(workouts, items, sets, p.dumbbell_basis).filter((s) => s.date <= today);
  let step = startStep(p.fitness_level, p.ability?.last_trained);
  let peak = step;
  let good = 0;
  let hard = 0;
  let reason = list.length ? 'Based on your logged sessions.' : 'Your starting point. Logged sessions decide what comes next.';
  // Steps you already reached come back in half the sessions.
  const need = () => (step >= 8 ? null : step < peak ? Math.ceil(Math.min(12, GOOD_NEEDED[step]!) / 2) : GOOD_NEEDED[step]!);
  const move = (to: number, why: string) => {
    if (to === step) return;
    step = to;
    peak = Math.max(peak, step);
    good = 0;
    reason = why;
  };
  const rest = (from: string, to: string) => {
    const gap = daysBetween(from, to);
    if (gap > RESTART_AFTER) {
      move(afterBreak(step, gap), 'You had a longer break, so the plan restarts gently.');
      good = 0;
      hard = 0;
    }
  };
  list.forEach((s, i) => {
    if (i) rest(list[i - 1]!.date, s.date);
    if (s.verdict === 'hard') {
      hard++;
      good = Math.max(0, good - 1);
      if (hard >= 2) {
        move(Math.max(0, step - 1), 'Two hard sessions in a row, so the plan eases off one step.');
        hard = 0;
      }
      return;
    }
    hard = 0;
    if (s.verdict !== 'good') return;
    good++;
    const n = need();
    if (n !== null && good >= n) move(step + 1, `${n} good sessions, so the plan builds up one step.`);
  });
  const last = list[list.length - 1];
  const gap = last ? daysBetween(last.date, today) : null;
  if (last) rest(last.date, today);

  let hardDays = HARD_DAYS[step]!;
  // After three weeks of data, plan for what you really do plus one, not for what you hoped to do.
  if (last && gap! <= REPEAT_AFTER && daysBetween(list[0]!.date, today) >= 21) {
    const recent = list.filter((s) => s.date > addDays(today, -21)).length / 3;
    hardDays = Math.min(hardDays, Math.max(2, Math.ceil(recent) + 1));
  }
  return {
    step, level: LEVELS[Math.floor(step / 3)]!, stage: (step % 3) as 0 | 1 | 2, hardDays, good, needed: need(), gap,
    returning: gap !== null && gap >= REPEAT_AFTER && gap <= RESTART_AFTER, lighter: last?.verdict === 'hard', reason,
  };
}

/** Exercises that hurt and that you have not cleared again. */
export const hurtExercises = (items: WorkoutExercise[]) => new Set(items.filter((i) => i.feedback?.includes('pain') && !i.pain_resolved_at).map((i) => i.exercise_id));

/** Everything the planner needs to know from your past sessions. */
export interface TrainingLog {
  state: TrainingState;
  timing: number;
  hurt: Set<string>;
}
export const trainingLog = (p: Pick<FitnessProfile, 'fitness_level' | 'ability' | 'dumbbell_basis'>, workouts: Workout[], items: WorkoutExercise[], sets: WorkoutSet[], today: string): TrainingLog => ({
  state: trainingState(p, workouts, items, sets, today), timing: timingFactor(workouts, items, sets), hurt: hurtExercises(items),
});
