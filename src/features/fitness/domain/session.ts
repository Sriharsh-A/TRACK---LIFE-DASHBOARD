import { addDays, weekStart } from './dates';
import type { Workout, WorkoutExercise, WorkoutSet } from './types';

export interface Performance {
  date: string;
  targetSets: number;
  sets: { reps: number | null; weight: number | null; seconds: number | null }[];
}

/** Past performances per exercise, newest first. Only finished workouts count. */
export function performanceHistory(workouts: Workout[], items: WorkoutExercise[], sets: WorkoutSet[]): Map<string, Performance[]> {
  const done = new Map(workouts.filter((w) => w.status === 'completed').map((w) => [w.id, w]));
  const setsByItem = new Map<string, WorkoutSet[]>();
  for (const s of sets) setsByItem.set(s.workout_exercise_id, [...(setsByItem.get(s.workout_exercise_id) ?? []), s]);
  const out = new Map<string, Performance[]>();
  for (const item of items) {
    const workout = done.get(item.workout_id);
    const mine = setsByItem.get(item.id);
    if (!workout || !mine?.length) continue;
    const perf: Performance = {
      date: workout.completed_at ?? workout.planned_for ?? '',
      targetSets: item.target_sets ?? mine.length,
      sets: [...mine].sort((a, b) => a.set_number - b.set_number).map((s) => ({ reps: s.reps, weight: s.weight_kg, seconds: s.duration_seconds })),
    };
    out.set(item.exercise_id, [...(out.get(item.exercise_id) ?? []), perf]);
  }
  for (const list of out.values()) list.sort((a, b) => b.date.localeCompare(a.date));
  return out;
}

/** Active training time: pauses are excluded, including one that is still running. */
export function elapsedSeconds(w: Pick<Workout, 'started_at' | 'completed_at' | 'paused_at' | 'paused_seconds'>, now: number): number {
  if (!w.started_at) return 0;
  const end = w.completed_at ? Date.parse(w.completed_at) : w.paused_at ? Date.parse(w.paused_at) : now;
  return Math.max(0, Math.floor((end - Date.parse(w.started_at)) / 1000) - w.paused_seconds);
}

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`;
};

export interface Summary {
  sets: number;
  exercises: number;
  /** kg × reps over all sets that had a weight. */
  volumeKg: number;
  /** Exercises where a heavier weight was used than ever before. Needs earlier data to compare. */
  bests: string[];
}

export function summarise(items: WorkoutExercise[], sets: WorkoutSet[], earlier: Map<string, Performance[]>): Summary {
  const byItem = new Map(items.map((i) => [i.id, i]));
  const mine = sets.filter((s) => byItem.has(s.workout_exercise_id));
  const top = new Map<string, number>();
  for (const s of mine) {
    const ex = byItem.get(s.workout_exercise_id)!.exercise_id;
    if (s.weight_kg && s.reps) top.set(ex, Math.max(top.get(ex) ?? 0, s.weight_kg));
  }
  const bests = [...top].filter(([ex, kg]) => {
    const before = (earlier.get(ex) ?? []).flatMap((p) => p.sets.map((s) => s.weight ?? 0));
    return before.some((v) => v > 0) && kg > Math.max(...before);
  });
  return {
    sets: mine.length,
    exercises: new Set(mine.map((s) => s.workout_exercise_id)).size,
    volumeKg: Math.round(mine.reduce((t, s) => t + (s.weight_kg ?? 0) * (s.reps ?? 0), 0)),
    bests: bests.map(([ex]) => ex),
  };
}

export interface WeekDay {
  date: string;
  state: 'done' | 'missed' | 'planned' | 'rest';
}

/** Monday to Sunday, and how many of the sessions due so far were done. */
export function weekConsistency(workouts: Workout[], today: string): { days: WeekDay[]; done: number; planned: number } {
  const monday = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i): WeekDay => {
    const date = addDays(monday, i);
    const mine = workouts.filter((w) => w.planned_for === date);
    if (mine.some((w) => w.status === 'completed')) return { date, state: 'done' };
    if (!mine.length) return { date, state: 'rest' };
    return { date, state: date < today || mine.every((w) => w.status === 'skipped') ? 'missed' : 'planned' };
  });
  return { days, done: days.filter((d) => d.state === 'done').length, planned: days.filter((d) => d.state !== 'rest').length };
}

/** "8-12", "10", "20-45s" */
export function parseTarget(target: string | null): { low: number; high: number; timed: boolean } | null {
  const m = /^(\d+)(?:-(\d+))?(s?)$/.exec(target ?? '');
  return m ? { low: Number(m[1]), high: Number(m[2] ?? m[1]), timed: m[3] === 's' } : null;
}
