import type { TrainingLog, TrainingState } from './adapt';
import { RESTART_AFTER, trainingState } from './adapt';
import { addDays, daysBetween, weekday } from './dates';
import { DURATIONS, kindOf, PAIR_REST, rangeFor, scaled, strengthSeconds, timeOf, totalSeconds, type Timed } from './duration';
import { easierThan, exerciseById, exerciseBySlug, EXERCISES, versionsOf, type Exercise, type Pattern } from './exercises';
import { avoidedTags } from './limitations';
import { atMost, loadsFor, stepWeight, type Loads } from './loads';
import type { Performance } from './session';
import type { Ability, Breakdown, Equipment, FitnessProfile, Focus, Goal, HealthFlag, Level, Limitation, Progression, Space, SplitPref, TrainingMode, Workout } from './types';

/**
 * Deterministic planner: the same profile, history and date always give the same plan.
 * Which numbers are evidence and which are assumptions is listed in docs/FITNESS_AUDIT.md.
 */
export interface PlanContext {
  mode: TrainingMode;
  equipment: Set<Equipment>;
  loads: Loads;
  /** How many dumbbells of the same weight you can hold at once. */
  dumbbells: 1 | 2;
  goals: Goal[];
  minutes: number;
  space: Space;
  avoid: Set<string>;
  split: SplitPref;
  days: number[];
  ability: Ability;
  state: TrainingState;
  timing: number;
  /** Exercises that hurt and were not cleared since. */
  hurt: Set<string>;
  /** Health questions: 'light' and 'stop' last until you confirm that a doctor cleared you. */
  health: 'ok' | 'light' | 'stop';
  /** You said you feel tired today. */
  tired: boolean;
}

const ALL: Equipment[] = ['dumbbells', 'bench', 'barbell', 'rack', 'kettlebell', 'bands', 'pullup_bar', 'cable', 'machines', 'cardio_machine'];
const RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

const NEEDS_DOCTOR: HealthFlag[] = ['condition', 'advice', 'pregnant', 'kidney', 'diabetes_medicine'];
export function healthGate(p: Pick<FitnessProfile, 'health_flags' | 'health_cleared_on'>): PlanContext['health'] {
  const flags = p.health_flags ?? [];
  if (p.health_cleared_on) return 'ok';
  return flags.includes('symptoms') ? 'stop' : flags.some((f) => NEEDS_DOCTOR.includes(f)) ? 'light' : 'ok';
}

export function planContext(p: FitnessProfile, limitations: Limitation[], over: { mode?: TrainingMode; minutes?: number; tired?: boolean } = {}, log?: TrainingLog): PlanContext {
  const mode = over.mode ?? p.training_mode;
  const equipment: Equipment[] =
    mode === 'gym' ? ALL : mode === 'bodyweight' ? [] : mode === 'dumbbell' ? ['dumbbells', ...p.equipment.filter((e) => e === 'bench')] : p.equipment;
  return {
    mode, equipment: new Set(equipment), loads: loadsFor(p, mode), dumbbells: mode !== 'gym' && p.dumbbell_count === 1 ? 1 : 2,
    goals: p.goals, minutes: over.minutes ?? p.preferred_minutes ?? 30, space: p.workout_space ?? 'standard', avoid: avoidedTags(limitations),
    split: p.split, days: p.workout_days, ability: p.ability ?? {}, state: log?.state ?? trainingState(p, [], [], [], '2000-01-01'),
    timing: log?.timing ?? 1, hurt: log?.hurt ?? new Set(), health: healthGate(p), tired: over.tired ?? false,
  };
}

/** The safety gate. Everything TRACK offers passes through here: plans, swaps and extra workouts. */
export function allowed(e: Exercise, c: PlanContext): boolean {
  return !c.hurt.has(e.id) && !e.stress.some((t) => c.avoid.has(t)) && e.needs.every((n) => c.equipment.has(n)) && e.hands <= c.dumbbells && !(e.roomy && c.space === 'compact');
}

const HINGE = new Set(['dumbbell_rdl', 'barbell_rdl', 'barbell_row', 'kettlebell_deadlift', 'band_pull_through']);
/** What the starting check rules out for now. Not a safety block: you can still swap to it if your limitations allow. */
function withinReach(e: Exercise, a: Ability): boolean {
  if (a.floor === 'no' && e.floor) return false;
  if (a.step === 'no' && (e.pattern === 'lunge' || e.slug === 'jumping_jacks')) return false;
  if (a.hinge === 'no' && HINGE.has(e.slug)) return false;
  if (a.chair === 'no' && e.pattern === 'squat' && e.loaded && !e.needs.includes('machines')) return false;
  if (a.push_up === 'none' && ['wall_push_up', 'incline_push_up', 'push_up', 'feet_up_push_up', 'close_push_up', 'pike_push_up'].includes(e.slug)) return false;
  return true;
}
const fromStep = (e: Exercise) => e.from ?? RANK[e.level] * 3;

// ------------------------------------------------------------------ schedule
const SEQUENCES: Record<Exclude<SplitPref, 'auto'>, Focus[]> = {
  full_body: ['full_a', 'full_b', 'full_c'],
  upper_lower: ['upper', 'lower'],
  push_pull_legs: ['push', 'pull', 'legs'],
  muscle_group: ['chest', 'back', 'legs', 'shoulders'],
};
const nextTo = (a: number, b: number) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);
const monday = (d: number) => (d + 6) % 7;

/** The `size` chosen weekdays that lie furthest apart. */
function spread(days: number[], size: number): number[] {
  const sorted = [...new Set(days)].sort((a, b) => monday(a) - monday(b));
  let best: number[] = [];
  let bestScore = -1;
  const visit = (start: number, picked: number[]) => {
    if (picked.length === size) {
      const gaps = picked.map((d, i) => (size === 1 ? 7 : (picked[(i + 1) % size]! - d + 7) % 7));
      const score = Math.min(...gaps) * 100 - gaps.reduce((t, g) => t + g * g, 0);
      if (score > bestScore || !best.length) [best, bestScore] = [picked, score];
      return;
    }
    for (let i = start; i < sorted.length; i++) visit(i + 1, [...picked, sorted[i]!]);
  };
  if (size > 0) visit(0, []);
  return best;
}
const apart = (days: number[]) => days.every((a, i) => days.every((b, j) => i >= j || nextTo(a, b) > 1));

export interface WeekPlan {
  split: Exclude<SplitPref, 'auto'>;
  sequence: Focus[];
  /** Weekdays with a real workout. Your other chosen days become walking and mobility. */
  hard: number[];
  /** Why the plan differs from what you chose, if it does. */
  note: string | null;
}

/** The split and training days that suit your current level, not only the ones you ticked. */
export function weekPlan(c: PlanContext): WeekPlan {
  const count = Math.min(new Set(c.days).size, c.state.hardDays);
  let fullDays: number[] = [];
  for (let n = count; n > 0 && !fullDays.length; n--) {
    const days = spread(c.days, n);
    if (n === 1 || apart(days)) fullDays = days;
  }
  const beginner = c.state.level === 'beginner';
  const auto: WeekPlan['split'] = count <= 1 || (count <= 3 && fullDays.length >= 2) ? 'full_body' : count >= 5 && !beginner ? 'push_pull_legs' : 'upper_lower';
  let split = c.split === 'auto' ? auto : c.split;
  const notes: string[] = [];
  if ((split === 'push_pull_legs' && (beginner || count < 3)) || (split === 'muscle_group' && (beginner || count < 4)) || (split === 'upper_lower' && count < 2)) {
    notes.push(split === 'muscle_group'
      ? 'A muscle-group split needs four hard days and a base of regular training. Until then each muscle would be trained too rarely.'
      : beginner ? 'This split fits better after a base of regular training. For now each muscle is trained more often.' : 'This split needs more training days. With fewer, each muscle would be trained too rarely.');
    split = auto;
  }
  const hard = split === 'full_body' ? fullDays : spread(c.days, count);
  if (hard.length < new Set(c.days).size) notes.push(`${hard.length} hard ${hard.length === 1 ? 'day' : 'days'} a week fit your current training and recovery. Your other chosen days are walking and mobility.`);
  return { split, sequence: SEQUENCES[split], hard, note: notes.join(' ') || null };
}

/** Changes when the coming week has to be planned again. */
export const planSignature = (c: PlanContext) => {
  const w = weekPlan(c);
  return JSON.stringify([2, w.split, w.hard, [...c.days].sort(), c.mode, c.health]);
};

/** Which focus on which date for the next `horizon` days. Dates that already have a workout are left alone. */
export function schedule(today: string, c: PlanContext, workouts: Workout[], horizon = 7): { date: string; focus: Focus }[] {
  const { split, sequence, hard } = weekPlan(c);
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
    // Extra workouts you did yourself count towards the week too.
    const lastWeek = [...trained.keys()].filter((d) => d < date && d > addDays(date, -7)).length;
    const beside = trained.has(addDays(date, -1)) || trained.has(addDays(date, 1));
    if (c.health !== 'ok' || !hard.includes(weekday(date)) || lastWeek >= hard.length || (split === 'full_body' && beside)) {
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
export interface Prescription {
  range: [number, number];
  weight: number | null;
  note: string | null;
  method: Progression | null;
}
/** A heavier weight is only prescribed up to 10% above the last one (ACSM 2009: 2 to 10%). */
const MAX_JUMP = 0.1;
/** A bigger one is at most offered as something to try, never prescribed. */
const MAX_TRIAL = 0.25;

function baseRange(e: Exercise, c: PlanContext): [number, number] {
  if (!e.loaded || e.timed) return e.range;
  const kind = kindOf(e.pattern);
  const wanted: [number, number] =
    kind === 'iso' ? [10, 15]
      : c.goals.includes('get_stronger') ? (c.state.level === 'beginner' ? [6, 10] : [5, 8])
        : c.goals.includes('improve_endurance') && !c.goals.includes('build_muscle') ? [12, 20] : [8, 12];
  const [lo, hi] = [Math.max(e.range[0], wanted[0]), Math.min(e.range[1], wanted[1])];
  return hi - lo >= 2 ? [lo, hi] : e.range;
}

const valueOf = (e: Exercise, s: Performance['sets'][number]) => (e.timed ? s.seconds : s.reps) ?? 0;
/** The weight used for most sets, so one test set with more does not raise the plan. */
function workingWeight(p: Performance): number {
  const count = new Map<number, number>();
  for (const s of p.sets) if (s.weight) count.set(s.weight, (count.get(s.weight) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
}
const tooMuch = (p: Performance) => p.repsLeft === 0 || !!p.feedback?.length;
/** Every planned set reached the top, with something left. */
const topped = (e: Exercise, p: Performance, high: number) => {
  const sets = e.loaded ? p.sets.filter((s) => (s.weight ?? 0) >= workingWeight(p) - 0.01) : p.sets;
  const veryEasy = (p.repsLeft ?? 0) >= 5 && sets.every((s) => valueOf(e, s) >= (p.target?.low ?? e.range[0]));
  return !tooMuch(p) && sets.length >= p.targetSets && (veryEasy || sets.every((s) => valueOf(e, s) >= high));
};
const struggled = (e: Exercise, p: Performance | undefined, low: number) => !!p && (tooMuch(p) || p.sets.some((s) => valueOf(e, s) < low));

/**
 * Progress in this order: repetitions, then weight if the next one is close enough, otherwise more
 * repetitions, a slower lowering and an extra set. Two good sessions in a row are needed for each step.
 */
export function prescribe(e: Exercise, c: PlanContext, history: Performance[], today?: string): Prescription {
  const [low, high] = baseRange(e, c);
  const plain = (weight: number | null, note: string | null, method: Progression | null = null, range: [number, number] = [low, high]): Prescription => ({ range, weight, note, method });
  const last = history[0];
  if (!last) return plain(null, e.loaded ? 'First time: pick a weight you could lift 3 or 4 more times after the last rep.' : null);
  const before = history[1];
  const gap = today ? daysBetween(last.date.slice(0, 10), today) : 0;
  const target = (p: Performance) => p.target?.high ?? high;

  if (!e.loaded) {
    if (gap > RESTART_AFTER) return plain(null, 'It has been a while, so start again at the normal range.');
    const floor = last.target && last.target.low > low ? last.target.low : low;
    const now: [number, number] = [floor, Math.max(high, last.target?.high ?? high)];
    if (tooMuch(last) || c.tired || c.state.lighter || !before || !topped(e, last, now[1]) || !topped(e, before, target(before))) {
      return struggled(e, last, floor) && struggled(e, before, floor) ? plain(null, 'Back to the normal range after two hard sessions.') : plain(null, null, null, now);
    }
    const [step, cap] = e.timed ? [15, 60] : [5, 30];
    if (now[1] >= cap) return plain(null, 'You reached the top of this exercise. Slow it down, or swap to a harder version.', null, now);
    const from = Math.min(now[1], cap - step);
    return plain(null, 'You reached the top twice in a row, so the target moved up.', null, [from, from + step]);
  }

  const kg = workingWeight(last);
  if (!kg) return plain(null, null);
  // Time off is measured per exercise: your body forgets the one you did not do.
  if (gap > RESTART_AFTER) return plain(atMost(kg * (gap > 182 ? 0.65 : 0.8), e, c.loads), 'Lighter after the break. Strength comes back quickly if you build up again.');
  if (last.feedback?.includes('pain')) return plain(atMost(kg * 0.8, e, c.loads), 'Lighter, because this hurt before. Stop if it hurts again.');
  if (gap >= 14 || c.state.returning) return plain(kg, 'Repeat your last weight after the time off.');

  const same = (p?: Performance): p is Performance => !!p && Math.abs(workingWeight(p) - kg) < 0.01;
  const down = stepWeight(kg, e, c.loads, -1);
  if (struggled(e, last, low) && same(before) && struggled(e, before, low)) {
    return plain(last.progression ? kg : (down ?? kg), last.progression ? 'Two hard sessions in a row: back to normal sets at this weight.' : down === null ? 'Two hard sessions in a row at your lightest weight. Do fewer reps, or swap to an easier version.' : 'Two hard sessions in a row, so the weight drops one step.');
  }
  const method = last.progression ?? null;
  const range: [number, number] = method === 'reps' || method === 'trial' ? [high, high + 3] : [low, high];
  if (tooMuch(last)) return plain(kg, 'Last time was very hard. Same weight today, no need for more.', method, range);
  if (c.tired || c.state.lighter) return plain(kg, 'Lighter day: same weight, fewer sets, no push for more.', null);
  const ready = same(before) && (before.progression ?? null) === method && topped(e, last, target(last)) && topped(e, before, target(before));
  if (!ready) {
    const text: Record<Progression, string> = { reps: `Next weight is a big jump, so build up to ${high + 3} reps first.`, tempo: 'Lower slowly for three seconds on every rep.', extra_set: 'One extra set at the same weight.', trial: 'Same weight, more reps.' };
    return plain(kg, method ? text[method] : topped(e, last, target(last)) ? 'Top of the range. Repeat it once more, then it gets harder.' : 'Same weight. Aim for one more repetition.', method, range);
  }
  const up = stepWeight(kg, e, c.loads, 1);
  if (up !== null && up <= kg * (1 + MAX_JUMP) + 0.01) return plain(up, 'Two good sessions in a row, so the weight goes up a little.');
  if (method === null) return plain(kg, up === null ? 'This is your heaviest weight, so the reps go up.' : `Your next weight is ${Math.round((up / kg - 1) * 100)}% heavier. That is too big a step, so the reps go up first.`, 'reps', [high, high + 3]);
  if (method === 'reps') return plain(kg, 'Same weight, but lower slowly for three seconds on every rep.', 'tempo');
  if (method === 'tempo') return plain(kg, 'Same weight at normal speed, with one extra set.', 'extra_set');
  const trial = up !== null && up <= kg * (1 + MAX_TRIAL) ? ' If you feel strong, you may try the next weight for the first set only.' : up === null ? '' : ' A smaller plate or a harder version would help you progress further.';
  return plain(kg, `Same weight, more reps.${trial}`, 'trial', [high, high + 3]);
}

/** Which version of an exercise to do now: your check picks the start, your results move you from there. */
function currentVersion(e: Exercise, c: PlanContext, history: Map<string, Performance[]>, today: string): Exercise | null {
  const list = versionsOf(e);
  if (list.length === 1) return e;
  const usable = (x: Exercise | undefined): x is Exercise => !!x && allowed(x, c) && withinReach(x, c.ability);
  const known = list.filter((x) => history.has(x.id)).sort((a, b) => history.get(b.id)![0]!.date.localeCompare(history.get(a.id)![0]!.date) || list.indexOf(b) - list.indexOf(a))[0];
  let at: number;
  if (known && daysBetween(history.get(known.id)![0]!.date.slice(0, 10), today) <= 182) {
    at = list.indexOf(known);
    const [last, before] = history.get(known.id)!;
    const [low, high] = [last!.target?.low ?? known.range[0], last!.target?.high ?? known.range[1]];
    const harder = list[at + 1];
    const restarted = daysBetween(last!.date.slice(0, 10), today) > RESTART_AFTER;
    const calm = !c.tired && !c.state.lighter && !c.state.returning && !restarted;
    if (calm && harder && before && topped(known, last!, high) && topped(known, before, before.target?.high ?? high) && usable(harder) && RANK[harder.level] <= RANK[c.state.level] + 1) at++;
    else if (at > 0 && (restarted || last!.feedback?.includes('pain') || (struggled(known, last, low) && struggled(known, before, low) && (!known.loaded || stepWeight(workingWeight(last!), known, c.loads, -1) === null)))) at--;
  } else {
    at = startVersion(list[0]!.slug, c);
  }
  at = Math.min(at, list.length - 1);
  // A limitation may rule out this version: try easier ones first, then harder ones you have reached.
  for (let i = at; i >= 0; i--) if (usable(list[i])) return list[i]!;
  for (let i = at + 1; i < list.length; i++) if (usable(list[i]) && fromStep(list[i]!) <= c.state.step) return list[i]!;
  return null;
}
/** Unanswered questions start with the easier version. */
function startVersion(first: string, { ability: a, state }: PlanContext): number {
  const rank = RANK[state.level];
  switch (first) {
    case 'high_chair_squat': return a.chair === 'no' ? 0 : rank ? rank + 1 : 1;
    case 'dumbbell_chair_squat': return state.step >= 1 ? 1 : 0;
    case 'low_step_up': return rank ? rank + 1 : 0;
    case 'wall_push_up': return a.push_up === 'floor' ? 2 : a.push_up === 'counter' ? 1 : a.push_up === 'wall' ? 0 : rank;
    default: return rank ? 1 : 0;
  }
}

// ------------------------------------------------------------------ workout
/** Slots in order of importance. Later patterns in a slot are fallbacks. Pulling matches pushing. */
const SLOTS: Record<Exclude<Focus, 'recovery'>, Pattern[][]> = {
  full_a: [['squat', 'bridge'], ['push_h', 'push_v'], ['pull_h', 'pull_v'], ['hinge', 'bridge'], ['core'], ['biceps'], ['rear'], ['calf'], ['delts'], ['core']],
  full_b: [['bridge', 'hinge'], ['push_v', 'push_h'], ['pull_v', 'pull_h'], ['lunge', 'squat', 'bridge'], ['core'], ['rear'], ['triceps'], ['push_h'], ['calf'], ['core']],
  full_c: [['squat', 'lunge', 'bridge'], ['pull_h', 'pull_v'], ['push_h', 'push_v'], ['hinge', 'bridge'], ['core'], ['delts'], ['biceps'], ['triceps'], ['calf'], ['core']],
  upper: [['push_h', 'push_v'], ['pull_h', 'pull_v'], ['push_v', 'push_h'], ['pull_v', 'pull_h'], ['rear'], ['biceps'], ['triceps'], ['delts'], ['core'], ['core']],
  lower: [['squat', 'lunge', 'bridge'], ['hinge', 'bridge'], ['lunge', 'bridge', 'squat'], ['core'], ['calf'], ['bridge', 'hinge'], ['core']],
  push: [['push_h', 'push_v'], ['push_v', 'push_h'], ['push_h'], ['triceps'], ['delts'], ['core'], ['core'], ['triceps']],
  pull: [['pull_v', 'pull_h'], ['pull_h', 'pull_v'], ['rear'], ['biceps'], ['pull_h'], ['core'], ['biceps'], ['core']],
  legs: [['squat', 'lunge', 'bridge'], ['hinge', 'bridge'], ['lunge', 'bridge', 'squat'], ['calf'], ['core'], ['bridge', 'hinge'], ['core']],
  chest: [['push_h', 'push_v'], ['push_h'], ['triceps'], ['push_v', 'delts'], ['core'], ['triceps'], ['core']],
  back: [['pull_v', 'pull_h'], ['pull_h', 'pull_v'], ['rear'], ['biceps'], ['pull_h'], ['core'], ['biceps'], ['core']],
  shoulders: [['push_v', 'delts'], ['rear', 'pull_h'], ['delts'], ['biceps'], ['triceps'], ['core'], ['core'], ['pull_h']],
};
export const FOCUS_LABEL: Record<Focus, string> = {
  full_a: 'Full body A', full_b: 'Full body B', full_c: 'Full body C', upper: 'Upper body', lower: 'Lower body', push: 'Push', pull: 'Pull', legs: 'Legs',
  chest: 'Chest and triceps', back: 'Back and biceps', shoulders: 'Shoulders and arms', recovery: 'Walk and mobility',
};

export interface PlannedExercise {
  exercise: Exercise;
  sets: number;
  reps: string;
  rest: number;
  /** Per dumbbell when you hold two. */
  weight: number | null;
  note: string | null;
  method?: Progression | null;
  /** Exercises with the same number are done alternately. */
  pair?: number | null;
}
export interface Alternative {
  focus: Focus;
  minutes: number;
  label: string;
}
export interface PlannedWorkout {
  focus: Focus;
  title: string;
  mode: TrainingMode;
  /** What the plan really takes, with your own pace applied. */
  minutes: number;
  requested: number;
  range: [number, number];
  inRange: boolean;
  /** Why it is not the length you asked for, and what to do instead. */
  reason: string | null;
  alternatives: Alternative[];
  breakdown: Breakdown;
  /** Before your own pace, saved to compare with the real time. */
  estimate: Breakdown;
  strengthMinutes: number;
  cardioMinutes: number;
  items: PlannedExercise[];
  notes: string[];
}

/** Limits per step (see adapt.ts). Engineering assumptions around the ranges in the references. */
const SETS_PER_SESSION = [12, 15, 18, 18, 20, 22, 22, 24, 26];
const SETS_PER_EXERCISE = [2, 3, 3, 3, 3, 3, 4, 4, 4];
const WEEKLY_PER_MUSCLE = [10, 12, 14, 16, 16, 18, 18, 20, 20];
/** And never more than a third of the session. */
const CARDIO_MINUTES = [20, 20, 25, 20, 25, 30, 20, 25, 30];
const REST = { low: 120, up: 90, iso: 75, core: 45 } as const;
const COUNTED = new Set(['quads', 'glutes', 'hamstrings', 'chest', 'triceps', 'shoulders', 'back', 'biceps', 'calves', 'core']);

/** Working sets per muscle: the main one counts fully, helpers count half. */
export const muscleShares = (e: Exercise): [string, number][] =>
  e.pattern === 'cardio' || e.pattern === 'mobility' ? [] : e.muscles.filter((m) => COUNTED.has(m)).map((m, i) => [m, i ? 0.5 : 1]);
/** Sets done in the seven days up to and including today. */
export function weeklySets(history: Map<string, Performance[]>, today: string): Map<string, number> {
  const out = new Map<string, number>();
  const from = addDays(today, -6);
  for (const [id, list] of history) {
    const e = exerciseById.get(id);
    if (!e) continue;
    for (const p of list) {
      const date = p.date.slice(0, 10);
      if (date < from || date > today) continue;
      for (const [m, share] of muscleShares(e)) out.set(m, (out.get(m) ?? 0) + share * p.sets.length);
    }
  }
  return out;
}

function restFor(e: Exercise, c: PlanContext): number {
  const kind = kindOf(e.pattern);
  if (e.loaded && c.goals.includes('get_stronger') && c.state.level !== 'beginner' && (kind === 'low' || kind === 'up')) return 150;
  // Without a weight there is no reason to rest longer than about 90 seconds (Singer 2024).
  return e.loaded ? REST[kind] : Math.min(90, REST[kind]);
}

interface Candidate extends Timed {
  p: Prescription;
}

/** Real pulling needs something to pull. Lying raises train the back, but do not replace a row. */
const REAL_PULL = (e: Exercise) => e.pattern.startsWith('pull') && e.needs.length > 0 && e.slug !== 'dead_hang';

export function buildWorkout(focus: Focus, c: PlanContext, history: Map<string, Performance[]>, today: string, inner = false): PlannedWorkout {
  if (c.health !== 'ok' || focus === 'recovery') return easyDay(c);
  const { state } = c;
  const easy = c.tired || state.lighter || state.returning;
  const score = (e: Exercise) => {
    const last = history.get(e.id)?.[0]?.date.slice(0, 10);
    const age = last ? daysBetween(last, today) : 999;
    // Keep recent exercises, so there is something to progress on. Then prefer adding load.
    return (age >= 0 && age <= 28 ? 4 - age / 28 : 0) + (e.loaded ? 1 : 0) - EXERCISES.indexOf(e) / 1000;
  };
  const options = [...new Set(EXERCISES.filter((e) => e.pattern !== 'cardio' && e.pattern !== 'mobility').map((e) => currentVersion(e, c, history, today)).filter((e): e is Exercise => !!e))]
    .filter((e) => allowed(e, c) && withinReach(e, c.ability) && (versionsOf(e).length > 1 || fromStep(e) <= state.step || history.has(e.id)))
    .sort((a, b) => score(b) - score(a));

  const room = weeklySets(history, today);
  const cap = WEEKLY_PER_MUSCLE[state.step]!;
  const fits = (e: Exercise, sets: number, used: Map<string, number>) => muscleShares(e).every(([m, share], i) => i > 0 || (used.get(m) ?? 0) + share * sets <= cap);
  const add = (e: Exercise, sets: number, used: Map<string, number>) => muscleShares(e).forEach(([m, share]) => used.set(m, (used.get(m) ?? 0) + share * sets));

  const pool: Candidate[] = [];
  const reserved = new Map(room);
  let full = false;
  for (const slot of SLOTS[focus]) {
    const e = slot.map((pattern) => options.find((x) => x.pattern === pattern && !pool.some((y) => y.e.id === x.id || versionsOf(y.e).includes(x)))).find((x) => x);
    if (!e || pool.filter((x) => x.e.pattern === e.pattern).length >= 2) continue;
    if (!fits(e, 2, reserved)) {
      full = true;
      continue;
    }
    add(e, 2, reserved);
    const p = prescribe(e, c, history.get(e.id) ?? [], today);
    pool.push({ e, p, range: p.range, rest: restFor(e, c), sets: 2, method: p.method });
  }

  const short = c.minutes <= 20;
  const maxSets = Math.floor(SETS_PER_SESSION[state.step]! * (c.tired || state.lighter ? 0.7 : state.returning ? 0.85 : 1));
  const perExercise = c.tired || state.lighter ? 2 : state.returning ? Math.max(2, SETS_PER_EXERCISE[state.step]! - 1) : SETS_PER_EXERCISE[state.step]!;
  const cardio = cardioChoice(c);
  const maxCardio = !cardio ? 0 : Math.min(c.ability.walk === 'no' ? 10 : 99, short ? 5 : c.tired ? 15 : CARDIO_MINUTES[state.step]!, Math.ceil(c.minutes / 3));
  const share = c.goals.includes('improve_endurance') ? 0.25 : c.goals.includes('lose_fat') ? 0.2 : c.goals.includes('general_health') ? 0.15 : 0.1;
  const wantedCardio = short ? 0 : Math.min(maxCardio, c.minutes * share);
  const range = rangeFor(c.minutes);

  let best: { cost: number; items: Candidate[]; cardio: number; estimate: Breakdown; miss: number } | null = null;
  const smallest = Math.min(2, pool.length);
  for (let n = smallest; n <= pool.length; n++) {
    const used = new Map(room);
    let items = pool.slice(0, n).map((x) => ({ ...x }));
    items.forEach((x) => add(x.e, 2, used));
    if (short) items = paired(items);
    for (let more = true; more; ) {
      const total = items.reduce((t, x) => t + x.sets, 0);
      if (total > maxSets) break;
      const base = timeOf(items, c.minutes, 0);
      const fixed = totalSeconds(scaled(base, c.timing)) / 60;
      for (let m = 0; m <= maxCardio; m++) {
        if ((m && m < (short ? 3 : 5)) || (m && !items.length && m < 5)) continue;
        const minutes = fixed + m + (m && items.length ? c.timing : 0);
        const miss = minutes < range[0] ? range[0] - minutes : Math.max(0, minutes - range[1]);
        const cost = miss * 100 + Math.abs(minutes - c.minutes) + Math.abs(m - wantedCardio) * 0.5 + Math.max(0, Math.min(maxSets, c.minutes * 0.33) - total) * 0.8 + Math.abs(n - Math.min(6, Math.max(3, c.minutes / 9))) * 1.2;
        if (!best || cost < best.cost - 1e-9) best = { cost, items: items.map((x) => ({ ...x })), cardio: m, estimate: timeOf(items, c.minutes, m), miss };
      }
      // One more set where it helps most: planned extra sets first, then in order of importance.
      const next = items
        .filter((x) => x.sets < perExercise + (x.method === 'extra_set' && !easy ? 1 : 0) && fits(x.e, 1, used))
        .sort((a, b) => a.sets - Number(a.method === 'extra_set') - (b.sets - Number(b.method === 'extra_set')) || items.indexOf(a) - items.indexOf(b))[0];
      more = !!next;
      if (next) {
        next.sets++;
        add(next.e, 1, used);
      }
    }
  }
  if (!best) best = { cost: 0, items: [], cardio: 0, estimate: timeOf([], c.minutes, 0), miss: 99 };

  const items: PlannedExercise[] = best.items.map(({ e, p, rest, sets, pair }) => ({
    exercise: e, sets, reps: `${p.range[0]}-${p.range[1]}${e.timed ? 's' : ''}`, rest: pair != null ? PAIR_REST : rest, weight: p.weight, note: p.note, method: p.method, pair: pair ?? null,
  }));
  const ramp = items.find((i) => i.exercise.loaded);
  if (ramp) ramp.note = ['Do one lighter set of about 8 reps first.', ramp.note].filter(Boolean).join(' ');
  if (cardio && best.cardio) items.push(cardioItem(cardio, best.cardio, items.length > 0));

  const notes: string[] = [];
  if (state.returning) notes.push('Welcome back. Same weights as before the break, with fewer sets.');
  else if (state.gap !== null && state.gap > RESTART_AFTER) notes.push('Welcome back after a longer break. This starts lighter and shorter on purpose, and builds up as sessions go well.');
  if (state.lighter && !c.tired) notes.push('Your last session was very hard, so this one is lighter.');
  if (c.tired) notes.push('Lighter today because you feel tired: fewer sets, no push for more.');
  if (best.items.some((x) => x.pair != null)) notes.push('Do the paired exercises in turns. One muscle rests while the other works.');
  if (!options.some(REAL_PULL) && ['full_a', 'full_b', 'full_c', 'upper', 'pull', 'back'].includes(focus)) {
    notes.push('Pulling strength is limited here: without a band, a weight or a bar there is nothing to pull. One resistance band or dumbbell fixes that.');
  }
  return finish(focus, c, best.estimate, items, notes, best.items.length ? best.miss : 99, inner, history, today, full);
}

/** Neighbouring exercises for different muscles are done in turns, to save time in short sessions. */
function paired(items: Candidate[]): Candidate[] {
  const out = items.map((x) => ({ ...x }));
  for (let i = 0; i + 1 < out.length; i += 2) {
    const [a, b] = [out[i]!, out[i + 1]!];
    const overlap = muscleShares(a.e).some(([m]) => muscleShares(b.e).some(([n]) => n === m));
    if (!overlap) a.pair = b.pair = i / 2;
  }
  return out;
}

const CARDIO_ORDER = ['stationary_bike', 'march_in_place', 'step_touch', 'easy_walk', 'seated_march', 'shadow_boxing'];
/** Low impact only. Jumping is never chosen for you. */
function cardioChoice(c: PlanContext, easy = false): Exercise | null {
  const order = c.ability.walk === 'no' ? ['seated_march', ...CARDIO_ORDER] : easy ? ['easy_walk', ...CARDIO_ORDER] : CARDIO_ORDER;
  return order.map((s) => exerciseBySlug.get(s)!).find((e) => allowed(e, c) && withinReach(e, c.ability)) ?? null;
}
const cardioItem = (e: Exercise, minutes: number, after: boolean): PlannedExercise => ({
  exercise: e, sets: 1, reps: `${minutes * 60}s`, rest: 0, weight: null, method: null, pair: null,
  note: `Easy to moderate: you can talk, but not sing.${after && minutes >= 10 ? ' You may do half of it before the exercises, or switch to another easy movement.' : ''}`,
});

/** Walking and mobility, for the days between hard sessions and while a health question is open. */
function easyDay(c: PlanContext): PlannedWorkout {
  if (c.health === 'stop') {
    return { ...finish('recovery', c, timeOf([], 15, 0), [], [], 0, true), minutes: 0, inRange: false, reason: 'You reported chest pain, fainting or unusual breathlessness. Please see a doctor before you train. TRACK plans workouts again once you confirm that you were cleared.' };
  }
  const light = c.health === 'light';
  const stretches = EXERCISES.filter((e) => e.pattern === 'mobility' && allowed(e, c) && withinReach(e, c.ability)).map((e): Timed => ({ e, range: e.range, rest: 0, sets: 1 }));
  const cardio = cardioChoice(c, true);
  const most = !cardio ? 0 : c.ability.walk === 'no' ? 10 : light ? 15 : 30;
  const range = rangeFor(c.minutes);
  let best: { cost: number; n: number; m: number; estimate: Breakdown; miss: number } | null = null;
  for (let n = Math.min(3, stretches.length); n <= stretches.length; n++) {
    for (let m = 0; m <= most; m++) {
      if (m && m < 5) continue;
      const b = { ...timeOf(stretches.slice(0, n), c.minutes, m), warm: 0, cool: 0 };
      b.change = Math.max(0, n - 1) * 10 + stretches.slice(0, n).filter((x) => x.e.perSide).length * 10 + (m ? 30 : 0);
      b.setup = 0;
      const minutes = totalSeconds(scaled(b, c.timing)) / 60;
      const miss = minutes < range[0] ? range[0] - minutes : Math.max(0, minutes - range[1]);
      const cost = miss * 100 + Math.abs(minutes - c.minutes) - m * 0.01;
      if (!best || cost < best.cost - 1e-9) best = { cost, n, m, estimate: b, miss };
    }
  }
  const items: PlannedExercise[] = cardio && best!.m ? [cardioItem(cardio, best!.m, false)] : [];
  items.push(...stretches.slice(0, best!.n).map(({ e }) => ({ exercise: e, sets: 1, reps: `${e.range[0]}-${e.range[1]}s`, rest: 10, weight: null, note: null, method: null, pair: null })));
  const w = finish('recovery', c, best!.estimate, items, light ? ['You reported a health condition, medicine or advice that needs a doctor’s word first. Until you confirm it, TRACK plans only easy movement.'] : [], best!.miss, true);
  if (light) w.title = 'Easy movement';
  if (!w.inRange) w.reason = light ? 'Only easy movement is planned until a doctor has cleared you, so this stays short.' : `An easy day does not need ${c.minutes} minutes. This is enough to recover. A longer relaxed walk is fine if you enjoy it.`;
  return w;
}

/** What fills the first and last minutes. Uses the planned exercises themselves, so it respects every limitation. */
export const WARM_UP = 'Move easily until you feel warm, then do a few slow practice reps of the first exercises without weight.';
export const COOL_DOWN = 'Slow down, breathe calmly and gently stretch what feels tight.';

function finish(
  focus: Focus, c: PlanContext, estimate: Breakdown, items: PlannedExercise[], notes: string[], miss: number, inner: boolean,
  history?: Map<string, Performance[]>, today?: string, weekFull = false,
): PlannedWorkout {
  const breakdown = scaled(estimate, c.timing);
  const inRange = miss < 1e-9;
  let reason: string | null = null;
  const alternatives: Alternative[] = [];
  if (!inRange && !inner && history && today) {
    const works = (f: Focus, minutes: number) => buildWorkout(f, { ...c, minutes }, history, today, true).inRange;
    const shorter = [...DURATIONS].reverse().find((m) => m < c.minutes && works(focus, m));
    if (shorter) alternatives.push({ focus, minutes: shorter, label: `${shorter} min` });
    if (!focus.startsWith('full')) {
      const fuller = [c.minutes, ...[...DURATIONS].reverse().filter((m) => m < c.minutes && m > (shorter ?? 0))].find((m) => works('full_a', m));
      if (fuller) alternatives.push({ focus: 'full_a', minutes: fuller, label: `Full body, ${fuller} min` });
    }
    if (!alternatives.length) alternatives.push({ focus: 'recovery', minutes: Math.min(30, c.minutes), label: 'Walk and mobility' });
    const strengthSets = items.filter((i) => i.exercise.pattern !== 'cardio').reduce((t, i) => t + i.sets, 0);
    const atLimit = strengthSets >= Math.floor(SETS_PER_SESSION[c.state.step]! * (c.tired || c.state.lighter ? 0.7 : c.state.returning ? 0.85 : 1)) - 2;
    reason = !strengthSets
      ? 'Your limitations and equipment leave no suitable strength exercise for this focus.'
      : totalSeconds(breakdown) / 60 > rangeFor(c.minutes)[1]
        ? `Even the shortest useful version of this focus takes about ${Math.round(totalSeconds(breakdown) / 60)} minutes, because the same muscles need their rest between exercises.`
      : atLimit
        ? `${strengthSets} working sets and easy cardio are enough for one session at your current level. Filling ${c.minutes} minutes would add tiring work without much benefit.`
        : weekFull
          ? 'Some muscles already had enough sets this week, so this session stays shorter.'
          : `With your equipment and limitations there are not enough different useful exercises for ${c.minutes} minutes on this focus.`;
    if (c.minutes >= 60) reason += ' If you want to do more, take a separate easy walk of 20 to 30 minutes.';
  }
  return {
    focus, title: FOCUS_LABEL[focus], mode: c.mode, minutes: Math.max(1, Math.round(totalSeconds(breakdown) / 60)), requested: c.minutes, range: rangeFor(c.minutes), inRange, reason, alternatives,
    breakdown, estimate, strengthMinutes: strengthSeconds(breakdown) / 60, cardioMinutes: breakdown.cardio / 60, items, notes,
  };
}

const RELATED: Partial<Record<Pattern, Pattern[]>> = {
  squat: ['lunge', 'bridge', 'hinge'], lunge: ['squat', 'bridge', 'hinge'], hinge: ['bridge', 'squat', 'lunge'], bridge: ['hinge', 'squat'],
  push_h: ['push_v', 'triceps'], push_v: ['delts', 'push_h'], pull_h: ['pull_v', 'rear', 'biceps'], pull_v: ['pull_h', 'biceps'],
  biceps: ['pull_h', 'pull_v'], triceps: ['push_h'], delts: ['push_v', 'rear'], rear: ['pull_h', 'delts'], calf: ['core'], cardio: ['core'],
};

/** Safe alternatives for one exercise: same movement first, then related ones. After pain, those that stress the fewest of the same areas come first. */
export function substitutes(e: Exercise, c: PlanContext, exclude: Set<string>, hurt = false): Exercise[] {
  const patterns = [e.pattern, ...(RELATED[e.pattern] ?? [])];
  const versions = versionsOf(e);
  const shared = (x: Exercise) => (hurt ? x.stress.filter((t) => e.stress.includes(t)).length : 0);
  const rank = c.state.level === 'beginner' ? c.state.step : 9;
  return EXERCISES.filter((x) => x.id !== e.id && !exclude.has(x.id) && patterns.includes(x.pattern) && allowed(x, c) && withinReach(x, c.ability) && RANK[x.level] <= RANK[c.state.level] && (versions.includes(x) || fromStep(x) <= rank))
    .sort((a, b) => shared(a) - shared(b) || patterns.indexOf(a.pattern) - patterns.indexOf(b.pattern) || Number(b === easierThan(e)) - Number(a === easierThan(e)) || EXERCISES.indexOf(a) - EXERCISES.indexOf(b))
    .slice(0, 8);
}
