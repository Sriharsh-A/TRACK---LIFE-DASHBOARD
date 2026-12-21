import { addDays, daysBetween, weekday } from './dates';
import { exerciseBySlug, EXERCISES, type Exercise, type Pattern } from './exercises';
import { avoidedTags } from './limitations';
import type { Performance } from './session';
import type { Equipment, FitnessProfile, Focus, Goal, Level, Limitation, Space, SplitPref, TrainingMode, Workout } from './types';

/** Deterministic planner: the same profile, history and date always give the same plan. */
export interface PlanContext {
  mode: TrainingMode;
  equipment: Set<Equipment>;
  /** Owned dumbbell weights. Empty = unknown, or a gym with a full rack. */
  dumbbells: number[];
  level: Level;
  goals: Goal[];
  minutes: number;
  space: Space;
  avoid: Set<string>;
  split: SplitPref;
  days: number[];
}

const ALL: Equipment[] = ['dumbbells', 'bench', 'barbell', 'kettlebell', 'bands', 'pullup_bar', 'cable', 'machines', 'cardio_machine'];
const RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

export function planContext(p: FitnessProfile, limitations: Limitation[], over: { mode?: TrainingMode; minutes?: number } = {}): PlanContext {
  const mode = over.mode ?? p.training_mode;
  const equipment: Equipment[] =
    mode === 'gym' ? ALL : mode === 'bodyweight' ? [] : mode === 'dumbbell' ? ['dumbbells', ...p.equipment.filter((e) => e === 'bench')] : p.equipment;
  return {
    mode,
    equipment: new Set(equipment),
    dumbbells: mode === 'gym' ? [] : [...p.dumbbell_weights_kg].sort((a, b) => a - b),
    level: p.fitness_level ?? 'beginner',
    goals: p.goals,
    minutes: over.minutes ?? p.preferred_minutes ?? 30,
    space: p.workout_space ?? 'standard',
    avoid: avoidedTags(limitations),
    split: p.split,
    days: p.workout_days,
  };
}

/** The safety gate. Everything TRACK offers passes through here: plans, swaps and extra workouts. */
export function allowed(e: Exercise, c: PlanContext): boolean {
  return !e.stress.some((t) => c.avoid.has(t)) && e.needs.every((n) => c.equipment.has(n)) && !(e.roomy && c.space === 'compact');
}
const suitable = (e: Exercise, c: PlanContext) => allowed(e, c) && RANK[e.level] <= RANK[c.level];

// ------------------------------------------------------------------ schedule
const SEQUENCES: Record<Exclude<SplitPref, 'auto'>, Focus[]> = {
  full_body: ['full_a', 'full_b'],
  upper_lower: ['upper', 'lower'],
  push_pull_legs: ['push', 'pull', 'legs'],
};

export function focusSequence(split: SplitPref, days: number[], level: Level): Focus[] {
  if (split !== 'auto') return SEQUENCES[split];
  const adjacent = days.some((d) => days.includes((d + 1) % 7));
  if (days.length <= 1 || (days.length <= 3 && !adjacent)) return SEQUENCES.full_body;
  return days.length >= 5 && level !== 'beginner' ? SEQUENCES.push_pull_legs : SEQUENCES.upper_lower;
}

/** Which focus on which date for the next `horizon` days. Dates that already have a workout are left alone. */
export function schedule(today: string, c: PlanContext, workouts: Workout[], horizon = 7): { date: string; focus: Focus }[] {
  const sequence = focusSequence(c.split, c.days, c.level);
  const fullBody = sequence[0] === 'full_a';
  const taken = new Set(workouts.map((w) => w.planned_for));
  // What was, or will be, trained on each date. Missed and recovery sessions do not count.
  const trained = new Map<string, Focus>();
  for (const w of workouts) {
    const counts = w.status === 'completed' || (w.status !== 'skipped' && (w.planned_for ?? '') >= today);
    if (counts && w.planned_for && w.focus && w.focus !== 'recovery') trained.set(w.planned_for, w.focus);
  }
  const out: { date: string; focus: Focus }[] = [];
  for (let i = 0; i < horizon; i++) {
    const date = addDays(today, i);
    if (taken.has(date) || !c.days.includes(weekday(date))) continue;
    let run = 0;
    while (run < 7 && trained.has(addDays(date, -1 - run))) run++;
    // Full body needs a day between sessions; any split gets a recovery day after six in a row.
    if (run >= 6 || (fullBody && run >= 1)) {
      out.push({ date, focus: 'recovery' });
      continue;
    }
    const previous = [...trained].filter(([d]) => d < date).sort((a, b) => b[0].localeCompare(a[0]))[0]?.[1];
    const focus = sequence[(sequence.indexOf(previous as Focus) + 1) % sequence.length]!;
    trained.set(date, focus);
    out.push({ date, focus });
  }
  return out;
}

// ------------------------------------------------------------------ prescription
const STYLE: Record<Goal, { reps: [number, number]; rest: number }> = {
  get_stronger: { reps: [5, 8], rest: 120 },
  build_muscle: { reps: [8, 12], rest: 90 },
  general_health: { reps: [8, 12], rest: 75 },
  lose_fat: { reps: [10, 15], rest: 60 },
  improve_endurance: { reps: [12, 20], rest: 45 },
};
const PRIORITY: Goal[] = ['get_stronger', 'build_muscle', 'lose_fat', 'improve_endurance', 'general_health'];
const styleFor = (goals: Goal[]) => STYLE[PRIORITY.find((g) => goals.includes(g)) ?? 'general_health'];

/** Next weight up (or down). Uses the dumbbells you own; otherwise standard gym steps. */
export function stepWeight(kg: number, e: Exercise, owned: number[], direction: 1 | -1): number | null {
  if (e.needs.includes('dumbbells') && owned.length) {
    return (direction === 1 ? owned.find((w) => w > kg + 0.01) : [...owned].reverse().find((w) => w < kg - 0.01)) ?? null;
  }
  const next = kg + direction * (e.needs.includes('machines') ? 5 : e.needs.includes('kettlebell') ? 4 : 2.5);
  return next > 0 ? next : null;
}

export interface Prescription {
  range: [number, number];
  weight: number | null;
  note: string | null;
}

/**
 * Progressive overload by double progression: first more repetitions, then more weight.
 * Weight only rises after every planned set reached the top of the range.
 */
export function prescribe(e: Exercise, c: PlanContext, history: Performance[]): Prescription {
  const style = styleFor(c.goals).reps;
  let [low, high] = e.range;
  if (e.loaded && !e.timed) {
    const wanted: [number, number] = c.level === 'beginner' && style[0] < 6 ? [6, 10] : style;
    const lo = Math.max(low, wanted[0]);
    const hi = Math.min(high, wanted[1]);
    if (hi - lo >= 2) [low, high] = [lo, hi];
  }
  const last = history[0];
  if (!last) return { range: [low, high], weight: null, note: e.loaded ? 'First time: pick a weight you could lift about 3 more times.' : null };

  if (!e.loaded) {
    const worst = Math.min(...last.sets.map((s) => (e.timed ? s.seconds : s.reps) ?? 0));
    if (last.sets.length >= last.targetSets && worst >= high) {
      const [step, cap] = e.timed ? [15, 120] : [5, 40];
      const from = Math.min(worst, cap - step);
      return { range: [from, from + step], weight: null, note: 'You topped the range last time, so the target moved up.' };
    }
    return { range: [low, high], weight: null, note: null };
  }

  const working = (p: Performance) => Math.max(0, ...p.sets.map((s) => s.weight ?? 0));
  const kg = working(last);
  if (!kg) return { range: [low, high], weight: null, note: null };
  const atWeight = last.sets.filter((s) => (s.weight ?? 0) >= kg - 0.01);
  const all = (min: number) => atWeight.length >= last.targetSets && atWeight.every((s) => (s.reps ?? 0) >= min);
  const up = stepWeight(kg, e, c.dumbbells, 1);
  if (all(high) && up !== null) {
    // With few dumbbells the next one can be a big jump: earn a few extra repetitions first.
    if (up > kg * 1.2 && !all(high + 3)) return { range: [low, high + 3], weight: kg, note: `Next weight is a big jump. Reach ${high + 3} on every set first.` };
    return { range: [low, high], weight: up, note: 'You hit every set last time, so the weight goes up.' };
  }
  const missed = (p?: Performance) => !!p && working(p) >= kg - 0.01 && p.sets.some((s) => (s.reps ?? 0) < low);
  if (missed(last) && missed(history[1])) {
    return { range: [low, high], weight: stepWeight(kg, e, c.dumbbells, -1) ?? kg, note: 'Two hard sessions in a row, so the weight drops one step.' };
  }
  return { range: [low, high], weight: kg, note: all(high) ? 'Heaviest weight you have: slow the lowering down.' : 'Same weight. Aim for one more repetition.' };
}

// ------------------------------------------------------------------ workout
/** Slots in order of importance. Later patterns in a slot are fallbacks. */
const SLOTS: Record<Exclude<Focus, 'recovery'>, Pattern[][]> = {
  full_a: [['squat', 'lunge', 'hinge'], ['push_h', 'push_v'], ['pull_h', 'pull_v'], ['hinge'], ['core'], ['push_v', 'delts'], ['biceps'], ['calf'], ['core']],
  full_b: [['lunge', 'squat', 'hinge'], ['pull_v', 'pull_h'], ['push_v', 'push_h'], ['hinge'], ['core'], ['push_h'], ['triceps'], ['calf'], ['core']],
  upper: [['push_h', 'push_v'], ['pull_h', 'pull_v'], ['push_v', 'delts'], ['pull_v', 'pull_h'], ['biceps'], ['triceps'], ['delts'], ['core']],
  lower: [['squat', 'lunge'], ['hinge'], ['lunge', 'squat'], ['core'], ['calf'], ['hinge'], ['core']],
  push: [['push_h', 'push_v'], ['push_v', 'delts'], ['push_h'], ['triceps'], ['delts'], ['core']],
  pull: [['pull_v', 'pull_h'], ['pull_h', 'pull_v'], ['biceps'], ['pull_h'], ['core'], ['core']],
  legs: [['squat', 'lunge'], ['hinge'], ['lunge', 'squat'], ['calf'], ['hinge'], ['core']],
};
export const FOCUS_LABEL: Record<Focus, string> = {
  full_a: 'Full body A', full_b: 'Full body B', upper: 'Upper body', lower: 'Lower body',
  push: 'Push', pull: 'Pull', legs: 'Legs', recovery: 'Recovery and mobility',
};

export interface PlannedExercise {
  exercise: Exercise;
  sets: number;
  reps: string;
  rest: number;
  weight: number | null;
  note: string | null;
}
export interface PlannedWorkout {
  focus: Focus;
  title: string;
  mode: TrainingMode;
  minutes: number;
  items: PlannedExercise[];
}

const TRANSITION = 45;
const warmUpSeconds = (minutes: number) => (minutes >= 20 ? 300 : 120);
const setSeconds = (e: Exercise, range: [number, number], rest: number) => ((range[0] + range[1]) / 2) * (e.timed ? 1 : 4) * (e.perSide ? 2 : 1) + rest;

export function buildWorkout(focus: Focus, c: PlanContext, history: Map<string, Performance[]>, today: string): PlannedWorkout {
  const style = styleFor(c.goals);
  const chosen: { e: Exercise; p: Prescription; rest: number; sets: number }[] = [];
  const recovery = focus === 'recovery';
  const budget = (recovery ? Math.min(c.minutes, 20) : c.minutes) * 60;
  let used = recovery ? 0 : warmUpSeconds(c.minutes);

  const score = (e: Exercise) => {
    const last = history.get(e.id)?.[0]?.date.slice(0, 10);
    const age = last ? daysBetween(last, today) : 999;
    // Keep recent exercises, so there is something to progress on. Then prefer adding load.
    return (age <= 28 ? 4 - age / 28 : 0) + (e.loaded ? 1 : 0) - EXERCISES.indexOf(e) / 1000;
  };
  const pick = (patterns: Pattern[]): Exercise | null => {
    for (const pattern of patterns) {
      const best = EXERCISES.filter((e) => e.pattern === pattern && suitable(e, c) && !chosen.some((x) => x.e.id === e.id)).sort((a, b) => score(b) - score(a))[0];
      if (!best) continue;
      // Without weights, progress means a harder version, once the current one is easy.
      const harder = best.next ? exerciseBySlug.get(best.next) : undefined;
      const last = history.get(best.id)?.[0];
      const easy = !!last && last.sets.length >= last.targetSets && last.sets.every((s) => ((best.timed ? s.seconds : s.reps) ?? 0) >= best.range[1]);
      if (harder && easy && allowed(harder, c) && RANK[harder.level] <= RANK[c.level] + 1 && !chosen.some((x) => x.e.id === harder.id)) return harder;
      return best;
    }
    return null;
  };

  const slots: Pattern[][] = recovery ? Array.from({ length: 8 }, () => ['mobility'] as Pattern[]) : [...SLOTS[focus]];
  if (!recovery && c.goals.some((g) => g === 'lose_fat' || g === 'improve_endurance')) slots.splice(4, 0, ['cardio']);
  const wantedSets = recovery ? 1 : c.minutes <= 20 ? 2 : c.level === 'advanced' ? 4 : 3;
  for (const slot of slots) {
    const e = pick(slot);
    if (!e) continue;
    const p = prescribe(e, c, history.get(e.id) ?? []);
    const rest = recovery ? 10 : e.pattern === 'core' || e.pattern === 'cardio' ? Math.min(45, style.rest) : style.rest;
    const one = setSeconds(e, p.range, rest);
    // Use fewer sets before dropping an exercise. The first one is always included.
    const sets = [wantedSets, 2, 1].filter((n) => n <= wantedSets).find((n) => used + TRANSITION + one * n <= budget) ?? (chosen.length ? 0 : 1);
    if (!sets || (sets === 1 && wantedSets > 1 && chosen.length >= 3)) continue;
    chosen.push({ e, p, rest, sets });
    used += TRANSITION + one * sets;
  }
  // Spare time becomes extra sets, most important exercises first.
  const cap = c.level === 'advanced' ? 5 : 4;
  for (let added = !recovery; added; ) {
    added = false;
    for (const x of chosen) {
      const one = setSeconds(x.e, x.p.range, x.rest);
      if (x.sets < cap && used + one <= budget) {
        x.sets++;
        used += one;
        added = true;
      }
    }
  }
  return {
    focus,
    title: FOCUS_LABEL[focus],
    mode: c.mode,
    minutes: Math.max(1, Math.round(used / 60)),
    items: chosen.map(({ e, p, rest, sets }) => ({ exercise: e, sets, reps: `${p.range[0]}-${p.range[1]}${e.timed ? 's' : ''}`, rest, weight: p.weight, note: p.note })),
  };
}

const RELATED: Partial<Record<Pattern, Pattern[]>> = {
  squat: ['lunge', 'hinge'], lunge: ['squat', 'hinge'], hinge: ['squat', 'lunge'],
  push_h: ['push_v', 'triceps'], push_v: ['delts', 'push_h'], pull_h: ['pull_v', 'biceps'], pull_v: ['pull_h', 'biceps'],
  biceps: ['pull_h', 'pull_v'], triceps: ['push_h'], delts: ['push_v'], calf: ['core'], cardio: ['core'],
};

/** Safe alternatives for one exercise: same movement first, then related ones. */
export function substitutes(e: Exercise, c: PlanContext, exclude: Set<string>): Exercise[] {
  const patterns = [e.pattern, ...(RELATED[e.pattern] ?? [])];
  return EXERCISES.filter((x) => x.id !== e.id && !exclude.has(x.id) && patterns.includes(x.pattern) && suitable(x, c))
    .sort((a, b) => patterns.indexOf(a.pattern) - patterns.indexOf(b.pattern) || EXERCISES.indexOf(a) - EXERCISES.indexOf(b))
    .slice(0, 8);
}
