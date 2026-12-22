import type { Exercise, Pattern } from './exercises';
import type { Breakdown, Progression, Workout, WorkoutExercise, WorkoutSet } from './types';
import { elapsedSeconds } from './session';

/** Session time model. All values are engineering assumptions unless marked; see docs/FITNESS_AUDIT.md. */
type Row = readonly [minutes: number, low: number, high: number, warm: number, cool: number];
const TABLE: Row[] = [
  [15, 14, 17, 120, 60], [20, 19, 22, 180, 120], [30, 28, 33, 240, 150], [45, 43, 49, 300, 180],
  [60, 57, 65, 360, 240], [75, 71, 81, 420, 300], [90, 86, 97, 480, 300],
];
export const DURATIONS = TABLE.map(([m]) => m);

/** Between two listed lengths the values are interpolated; beyond them they scale. */
function row(minutes: number): Row {
  const first = TABLE[0]!;
  const last = TABLE[TABLE.length - 1]!;
  if (minutes <= first[0]) return [minutes, minutes - 1, minutes + 2, 120, 60];
  if (minutes >= last[0]) return [minutes, (minutes * last[1]) / last[0], (minutes * last[2]) / last[0], last[3], last[4]];
  const i = TABLE.findIndex(([m]) => m >= minutes);
  const [a, b] = [TABLE[i - 1]!, TABLE[i]!];
  const t = (minutes - a[0]) / (b[0] - a[0]);
  const mix = (k: 1 | 2 | 3 | 4) => a[k] + (b[k] - a[k]) * t;
  return [minutes, mix(1), mix(2), Math.round(mix(3)), Math.round(mix(4))];
}
export const rangeFor = (minutes: number): [number, number] => [row(minutes)[1], row(minutes)[2]];

export type Kind = 'low' | 'up' | 'iso' | 'core';
export const kindOf = (p: Pattern): Kind =>
  p === 'core' ? 'core' : ['squat', 'lunge', 'hinge', 'bridge'].includes(p) ? 'low' : p.startsWith('push') || p.startsWith('pull') ? 'up' : 'iso';

const setupSeconds = (e: Exercise) =>
  e.needs.includes('barbell') ? 90 : e.needs.includes('dumbbells') || e.needs.includes('kettlebell') ? 45 : e.needs.length ? 30 : 20;
const RAMP_UP = 75; // one lighter set of the first weighted exercise, with its rest
const BETWEEN = 60;
const SWITCH_SIDE = 10;
/** Rest when two exercises alternate: each muscle also rests while the other one works. */
export const PAIR_REST = 45;

export interface Timed {
  e: Exercise;
  range: [number, number];
  rest: number;
  sets: number;
  method?: Progression | null;
  pair?: number | null;
}
const setSeconds = ({ e, range, method }: Timed) => {
  const mid = (range[0] + range[1]) / 2;
  const each = e.timed ? 1 : method === 'tempo' ? 5 : e.slug === 'tempo_squat' ? 6 : kindOf(e.pattern) === 'low' || kindOf(e.pattern) === 'up' ? 3.5 : 3;
  return mid * each * (e.perSide ? 2 : 1);
};

/** Seconds per part. No rest is counted after the last set, and every set and side change is. */
export function timeOf(items: Timed[], minutes: number, cardioMinutes: number): Breakdown {
  const [, , , warm, cool] = row(minutes);
  const b: Breakdown = { warm, work: 0, rest: 0, setup: 0, change: 0, cardio: cardioMinutes * 60, cool };
  items.forEach((x, i) => {
    const partner = x.pair != null && items[i - 1]?.pair === x.pair;
    b.work += x.sets * setSeconds(x);
    b.change += (x.e.perSide ? x.sets * SWITCH_SIDE : 0) + (i && !partner ? BETWEEN : 0);
    b.rest += x.pair != null ? (partner ? x.sets : x.sets - 1) * PAIR_REST : (x.sets - 1) * x.rest;
    b.setup += setupSeconds(x.e);
  });
  if (items.some((x) => x.e.loaded)) b.setup += RAMP_UP;
  if (cardioMinutes && items.length) b.change += BETWEEN;
  return b;
}

/** Applies your personal pace to everything except cardio, which runs by the clock. */
export const scaled = (b: Breakdown, factor: number): Breakdown => ({
  warm: b.warm * factor, work: b.work * factor, rest: b.rest * factor, setup: b.setup * factor, change: b.change * factor, cardio: b.cardio, cool: b.cool * factor,
});
export const strengthSeconds = (b: Breakdown) => b.work + b.rest + b.setup + b.change;
export const totalSeconds = (b: Breakdown) => b.warm + strengthSeconds(b) + b.cardio + b.cool;

/** Whole minutes per part that still add up to the whole total. */
export function wholeMinutes(seconds: number[]): number[] {
  const exact = seconds.map((s) => s / 60);
  const out = exact.map(Math.floor);
  let left = Math.round(exact.reduce((t, n) => t + n, 0)) - out.reduce((t, n) => t + n, 0);
  const order = exact.map((n, i) => [n - Math.floor(n), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) if (left-- > 0) out[i]!++;
  return out;
}

const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * How long your sessions really take compared with the estimate. Needs three complete ones, uses the
 * last five, and is limited to 0.8–1.25 so one odd day cannot bend it. Paused time never counts.
 */
export function timingFactor(workouts: Workout[], items: WorkoutExercise[], sets: WorkoutSet[]): number {
  const ratios = workouts
    .filter((w) => w.status === 'completed' && w.plan_breakdown && w.completed_at)
    .sort((a, b) => b.completed_at!.localeCompare(a.completed_at!))
    .flatMap((w) => {
      const mine = items.filter((i) => i.workout_id === w.id);
      const complete = mine.length > 0 && mine.every((i) => i.status === 'done' && sets.filter((s) => s.workout_exercise_id === i.id).length >= (i.target_sets ?? 1));
      const estimate = totalSeconds(w.plan_breakdown!) - w.plan_breakdown!.cardio;
      const ratio = (elapsedSeconds(w, 0) - w.plan_breakdown!.cardio) / estimate;
      return complete && estimate > 0 && ratio > 0.4 && ratio < 2.5 ? [ratio] : [];
    })
    .slice(0, 5);
  return ratios.length < 3 ? 1 : Math.min(1.25, Math.max(0.8, median(ratios)));
}
