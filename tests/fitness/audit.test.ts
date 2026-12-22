import { describe, expect, it } from 'vitest';
import { trainingLog, trainingState } from '@/features/fitness/domain/adapt';
import { addDays, weekday } from '@/features/fitness/domain/dates';
import { rangeFor, scaled, timeOf, timingFactor, totalSeconds } from '@/features/fitness/domain/duration';
import { EXERCISES, exerciseBySlug } from '@/features/fitness/domain/exercises';
import { avoidedTags } from '@/features/fitness/domain/limitations';
import { loadsFor, platesPerEnd, stepWeight } from '@/features/fitness/domain/loads';
import { allowed, buildWorkout, planContext, prescribe, schedule, substitutes, weeklySets, weekPlan } from '@/features/fitness/domain/planner';
import { performanceHistory, summarise, type Performance } from '@/features/fitness/domain/session';
import { estimateTargets, suggestCalories, type TargetInput } from '@/features/fitness/domain/targets';
import type { Limitation } from '@/features/fitness/domain/types';
import { empty, live, perform, person, setsIn, type Logged } from './simulate';

/** One group per finding in docs/FITNESS_AUDIT.md, so none of them can come back unnoticed. */
const MONDAY = '2026-09-07';
const TOP = { reps: (_: number, high: number) => high };
const press = exerciseBySlug.get('dumbbell_floor_press')!;
const perf = (over: Partial<Performance> & { reps: number; kg: number | null; date?: string }): Performance => ({
  date: '2026-12-18', targetSets: 3, target: { low: 8, high: 12 }, repsLeft: null, feedback: [], progression: null,
  sets: Array.from({ length: 3 }, () => ({ reps: over.reps, weight: over.kg, seconds: null })), ...over,
});
const twice = (over: Parameters<typeof perf>[0]) => [perf(over), perf({ ...over, date: '2026-12-16' })];
const limit = (over: Partial<Limitation>): Limitation => ({ id: 'l', body_area: 'knee', description: null, severity: 'mild', avoid_tags: ['knee', 'impact'], active: true, ...over });
const full = (p = person(), log: Logged = empty(), date = MONDAY, over = {}, limits: Limitation[] = []) =>
  buildWorkout('full_a', planContext(p, limits, over, trainingLog(p, log.workouts, log.items, log.sets, date)), performanceHistory(log.workouts, log.items, log.sets), date);

describe('1: eases in, and builds up from results, not from weeks', () => {
  it('starts with fewer sets than later', () => {
    const weeks = live(person(), empty(), MONDAY, 5);
    const first = setsIn(weeks[0]!.plans[0]!.plan);
    expect(first).toBeLessThanOrEqual(12);
    expect(setsIn(weeks[4]!.plans[0]!.plan)).toBeGreaterThan(first);
  });
  it('weeks that pass without good sessions change nothing', () => {
    const missing = live(person(), empty(), MONDAY, 8, { share: 0.5 });
    expect(missing[7]!.state).toMatchObject({ step: 0, level: 'beginner' });
    expect(trainingState(person(), [], [], [], '2027-12-01').step).toBe(0);
  });
  it('the first answer is only the start: good training moves you up a level, trouble moves you down', () => {
    const up = live(person(), empty(), '2026-01-05', 30);
    expect(up[29]!.state.level).toBe('intermediate');
    const down = live(person({ fitness_level: 'advanced' }), empty(), MONDAY, 6, { reps: (low) => low - 4 });
    expect(down[5]!.state.level).not.toBe('advanced');
  });
});

describe('2: beginners get rest between hard days', () => {
  it('six chosen days become three hard ones, never two in a row', () => {
    const p = person({ workout_days: [1, 2, 3, 4, 5, 6] });
    const hard = schedule(MONDAY, planContext(p, [], {}, trainingLog(p, [], [], [], MONDAY)), [], 14).filter((d) => d.focus !== 'recovery').map((d) => d.date);
    expect(hard).toHaveLength(6);
    for (const d of hard) expect(hard).not.toContain(addDays(d, 1));
  });
  it.each([[1, 2], [0, 6], [1, 3, 5], [2, 4, 6], [1, 2, 4, 5], [0, 1, 2, 3, 4, 5, 6]])('chosen days %s stay on those days', (...days) => {
    const p = person({ workout_days: days });
    for (const d of schedule(MONDAY, planContext(p, []), [])) expect(days).toContain(weekday(d.date));
  });
});

describe('3: easier and harder versions', () => {
  const squat = (p: ReturnType<typeof person>, log = empty()) => full(p, log).items[0]!.exercise.slug;
  it('starts at the version you can do', () => {
    const bare = { equipment: [] };
    expect(squat(person({ ...bare, ability: { chair: 'no' } }))).toBe('high_chair_squat');
    expect(squat(person({ ...bare, ability: { chair: 'yes' } }))).toBe('chair_squat');
    const push = (push_up: 'wall' | 'counter' | 'floor') => full(person({ ...bare, ability: { push_up } })).items.find((i) => i.exercise.pattern === 'push_h')!.exercise.slug;
    expect([push('wall'), push('counter'), push('floor')]).toEqual(['wall_push_up', 'incline_push_up', 'push_up']);
  });
  it('goes back one version after two sessions below the target', () => {
    const p = person({ equipment: [] });
    const log = empty();
    live(p, log, MONDAY, 2, { reps: (low) => low - 4 });
    expect(squat(p, log)).toBe('high_chair_squat');
  });
});

describe('4: time off', () => {
  const trained = (weeks: number) => {
    const log = empty();
    live(person(), log, MONDAY, weeks);
    return log;
  };
  const log = trained(6);
  const last = log.workouts[log.workouts.length - 1]!.planned_for!;
  const kg = (days: number) => full(person(), log, addDays(last, days)).items.find((i) => i.exercise.id === press.id)?.weight ?? 0;
  it('repeats the weight after two weeks, starts lighter after four, with fewer sets', () => {
    expect(kg(16)).toBe(kg(3));
    expect(kg(35)).toBeLessThan(kg(3));
    expect(kg(200)).toBeLessThan(kg(35));
    expect(setsIn(full(person(), log, addDays(last, 16)))).toBeLessThan(setsIn(full(person(), log, addDays(last, 3))));
    expect(full(person(), log, addDays(last, 40)).notes.join()).toMatch(/longer break/);
  });
  it('restarts gently and gets back faster than the first time', () => {
    const p = person({ fitness_level: 'intermediate' });
    const past = empty();
    live(p, past, MONDAY, 5);
    const back = addDays(MONDAY, 5 * 7 + 63);
    const state = trainingState(p, past.workouts, past.items, past.sets, back);
    expect(state.step).toBe(3);
    expect(state.needed).toBeLessThan(trainingState(p, [], [], [], back).needed!);
  });
});

describe('5: no big jumps in weight', () => {
  const c = (over = {}) => ({ ...planContext(person({ dumbbell_weights_kg: [5, 10], plates: [], dumbbell_handle_kg: null, ...over }), []) });
  it('never prescribes 10 kg after 5 kg, whatever the results', () => {
    let last = twice({ reps: 12, kg: 5 });
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      const p = prescribe(press, c(), last);
      expect(p.weight).toBe(5);
      if (p.method) seen.push(p.method);
      last = twice({ reps: p.range[1], kg: 5, progression: p.method, target: { low: p.range[0], high: p.range[1] } });
    }
    expect([...new Set(seen)]).toEqual(['reps', 'tempo', 'extra_set', 'trial']);
  });
  it('no automatic increase is above 10% in months of perfect training', () => {
    const log = empty();
    live(person({ equipment: ['dumbbells', 'barbell', 'bench', 'bands'] }), log, MONDAY, 26, { ...TOP, repsLeft: 5 });
    const before = new Map<string, number>();
    for (const i of log.items) {
      if (!i.target_weight_kg) continue;
      const was = before.get(i.exercise_id);
      if (was) expect(i.target_weight_kg / was).toBeLessThanOrEqual(1.1001);
      before.set(i.exercise_id, i.target_weight_kg);
    }
    expect(before.size).toBeGreaterThan(5);
  });
});

describe('6: health questions come first', () => {
  it.each(['condition', 'advice', 'pregnant', 'kidney', 'diabetes_medicine'] as const)('%s allows only easy movement until cleared', (flag) => {
    const w = full(person({ health_flags: [flag] }));
    expect(w.items.every((i) => ['cardio', 'mobility'].includes(i.exercise.pattern))).toBe(true);
    expect(w.cardioMinutes).toBeLessThanOrEqual(15);
    expect(setsIn(full(person({ health_flags: [flag], health_cleared_on: '2026-09-01' })))).toBeGreaterThan(5);
  });
  it('symptoms stop everything, and say why', () => {
    const w = full(person({ health_flags: ['symptoms'] }));
    expect(w.items).toEqual([]);
    expect(w.reason).toMatch(/doctor/);
  });
});

describe('7: ability decides, body weight alone never restricts', () => {
  it('the same plan at any body weight, and different plans at the same weight', () => {
    const plan = (over: object) => full(person(over)).items.map((i) => [i.exercise.slug, i.sets, i.reps]);
    expect(plan({ start_weight_kg: 150, target_weight_kg: 90 })).toEqual(plan({ start_weight_kg: 65, target_weight_kg: 60 }));
    expect(plan({ start_weight_kg: 150, ability: { floor: 'no', chair: 'no' } })).not.toEqual(plan({ start_weight_kg: 150 }));
  });
  it('leaves floor exercises out for someone who cannot get up from the floor', () => {
    for (const equipment of [[], ['dumbbells'], ['bands']] as const) {
      const w = full(person({ equipment: [...equipment], ability: { floor: 'no' } }));
      expect(w.items.filter((i) => i.exercise.floor)).toEqual([]);
      expect(setsIn(w)).toBeGreaterThan(3);
    }
  });
});

describe('8: effort, fatigue and pain', () => {
  const c = { ...planContext(person({ dumbbell_weights_kg: [10, 11], plates: [], dumbbell_handle_kg: null }), []) };
  it('raises the weight after two good sessions, not when it was a struggle', () => {
    expect(prescribe(press, c, twice({ reps: 12, kg: 10 })).weight).toBe(11);
    for (const strain of [{ repsLeft: 0 }, { feedback: ['difficult' as const] }, { feedback: ['fatigue' as const] }]) {
      expect(prescribe(press, c, [perf({ reps: 12, kg: 10, ...strain }), perf({ reps: 12, kg: 10 })]).weight).toBe(10);
    }
    expect(prescribe(press, { ...c, tired: true }, twice({ reps: 12, kg: 10 })).weight).toBe(10);
  });
  it('an exercise that hurt is gone until resolved, then lighter; its swaps stress fewer of the same areas', () => {
    const p = person();
    const log = empty();
    perform(log, full(p), MONDAY);
    const item = log.items.find((i) => i.exercise_id === press.id)!;
    item.feedback = ['pain'];
    const context = planContext(p, [], {}, trainingLog(p, log.workouts, log.items, log.sets, '2026-09-09'));
    expect(allowed(press, context)).toBe(false);
    expect(full(p, log, '2026-09-09').items.map((i) => i.exercise.id)).not.toContain(press.id);
    const shared = substitutes(press, context, new Set(), true).map((x) => x.stress.filter((t) => press.stress.includes(t)).length);
    expect(shared).toEqual([...shared].sort((a, b) => a - b));
    item.pain_resolved_at = '2026-09-10T00:00:00Z';
    const again = full(p, log, '2026-09-11').items.find((i) => i.exercise.id === press.id)!;
    expect(again.weight!).toBeLessThan(9);
  });
  it('a tired day is lighter, and one very hard session makes the next one lighter', () => {
    const p = person({ fitness_level: 'intermediate' });
    expect(setsIn(full(p, empty(), MONDAY, { tired: true }))).toBeLessThan(setsIn(full(p)));
    const log = empty();
    perform(log, full(p), MONDAY, { repsLeft: 0 });
    expect(trainingState(p, log.workouts, log.items, log.sets, '2026-09-09').lighter).toBe(true);
    expect(setsIn(full(p, log, '2026-09-09'))).toBeLessThan(setsIn(full(p)));
  });
});

it('9: fat loss rests as long as muscle building', () => {
  const rests = (goal: 'lose_fat' | 'build_muscle') => new Map(full(person({ goals: [goal] })).items.filter((i) => i.exercise.pattern !== 'cardio').map((i) => [i.exercise.slug, i.rest]));
  const [a, b] = [rests('lose_fat'), rests('build_muscle')];
  for (const [slug, rest] of a) if (b.has(slug)) expect(rest).toBe(b.get(slug));
  expect(Math.max(...a.values())).toBe(120);
});

it('10: cardio is a real block that fits the goal, never above a third of the session', () => {
  for (const goal of ['lose_fat', 'improve_endurance', 'general_health', 'build_muscle'] as const) {
    const w = full(person({ goals: [goal], equipment: [] }), empty(), MONDAY, { minutes: 60 });
    expect(w.cardioMinutes).toSatisfy((m: number) => m >= 5 && m <= 20);
    const last = w.items[w.items.length - 1]!;
    expect(last).toMatchObject({ sets: 1 });
    expect(last.exercise.pattern).toBe('cardio');
  }
});

it('11: pulls at least as much as it pushes over a week', () => {
  for (const equipment of [['dumbbells'], ['bands'], ['barbell'], ['dumbbells', 'bench', 'pullup_bar']] as const) {
    for (const fitness_level of ['beginner', 'intermediate'] as const) {
      const [week] = live(person({ equipment: [...equipment], fitness_level, workout_days: [1, 2, 4, 5] }), empty(), MONDAY, 1);
      const count = (pattern: string[]) => week!.plans.flatMap((x) => x.plan.items).filter((i) => pattern.includes(i.exercise.pattern)).reduce((t, i) => t + i.sets, 0);
      expect(count(['pull_h', 'pull_v', 'rear']), `${equipment} ${fitness_level}`).toBeGreaterThanOrEqual(count(['push_h', 'push_v']));
    }
  }
});

describe('12: real rods and plates, no rack assumed', () => {
  const p = person();
  it('lists only weights whose plates exist, equal on every end', () => {
    const l = loadsFor(p, 'home');
    expect(l.bar.slice(0, 4)).toEqual([6, 8.5, 11, 13.5]);
    expect(l.bar[l.bar.length - 1]).toBe(41);
    expect(l.pair).toEqual([1.5, 4, 6.5, 9, 11.5, 14, 16.5, 19]);
    expect(Math.max(...l.single)).toBe(36.5);
    const row = exerciseBySlug.get('barbell_row')!;
    for (const kg of l.bar) expect(6 + 2 * platesPerEnd(kg, row, p)!.reduce((t, x) => t + x, 0)).toBeCloseTo(kg);
    expect(platesPerEnd(9, press, p)).toEqual([2.5, 1.25]);
    expect(stepWeight(41, row, l, 1)).toBeNull();
  });
  it('needs a rack for back squats and bench presses at home', () => {
    const c = planContext(person({ equipment: ['barbell', 'bench', 'dumbbells'], fitness_level: 'advanced' }), []);
    const plain = EXERCISES.filter((e) => allowed(e, c)).map((e) => e.slug);
    expect(plain).not.toContain('barbell_back_squat');
    expect(plain).not.toContain('barbell_bench_press');
    expect(plain).toContain('barbell_row');
  });
  it('compares per dumbbell, also when both were written together', () => {
    const log = empty();
    perform(log, full(p), MONDAY);
    const item = log.items.find((i) => i.exercise_id === press.id)!;
    for (const s of log.sets.filter((x) => x.workout_exercise_id === item.id)) Object.assign(s, { weight_kg: 18, weight_basis: 'total' });
    expect(performanceHistory(log.workouts, log.items, log.sets).get(press.id)![0]!.sets[0]!.weight).toBe(9);
    const mine = log.sets.filter((s) => s.workout_exercise_id === item.id);
    expect(summarise([item], mine, new Map()).volumeKg).toBe(mine.reduce((t, s) => t + 18 * s.reps!, 0));
  });
  it('one dumbbell never gets a two-dumbbell exercise', () => {
    expect(full(person({ dumbbell_count: 1 })).items.every((i) => i.exercise.hands < 2)).toBe(true);
  });
});

describe('13: a limitation can be opened up movement by movement', () => {
  it('only with a confirmed professional, and only for that limitation', () => {
    expect(avoidedTags([limit({ cleared_tags: ['knee'] })])).toContain('knee'); // no date, no clearance
    expect(avoidedTags([limit({ cleared_tags: ['knee'], cleared_on: MONDAY })])).toEqual(new Set(['impact']));
    expect(avoidedTags([limit({ cleared_tags: ['knee'], cleared_on: MONDAY }), limit({ id: 'x', body_area: 'other', avoid_tags: ['knee'] })])).toContain('knee');
  });
});

it('14: a movement of the injured area cannot be unticked', () => {
  expect(avoidedTags([limit({ avoid_tags: [] })])).toEqual(new Set(['knee', 'impact']));
  const w = full(person(), empty(), MONDAY, {}, [limit({ avoid_tags: [] })]);
  expect(w.items.some((i) => i.exercise.stress.includes('knee'))).toBe(false);
});

it('15: one good session is not enough for more weight', () => {
  const c = planContext(person({ dumbbell_weights_kg: [10, 11], plates: [], dumbbell_handle_kg: null }), []);
  expect(prescribe(press, c, [perf({ reps: 12, kg: 10 })]).weight).toBe(10);
  expect(prescribe(press, c, [perf({ reps: 12, kg: 10 }), perf({ reps: 9, kg: 10 })]).weight).toBe(10);
});

it('15: the weight only drops after two hard sessions at that same weight', () => {
  const c = planContext(person({ dumbbell_weights_kg: [9, 10, 11], plates: [], dumbbell_handle_kg: null }), []);
  const hard = (kg: number) => perf({ reps: 5, kg });
  expect(prescribe(press, c, [hard(10), perf({ reps: 10, kg: 10 })]).weight).toBe(10);
  expect(prescribe(press, c, [hard(10), hard(11)]).weight).toBe(10);
  expect(prescribe(press, c, [hard(10), hard(10)]).weight).toBe(9);
});

describe('16: the time is honest', () => {
  it('keeps the agreed ranges', () => {
    expect([15, 20, 30, 45, 60, 75, 90].map(rangeFor)).toEqual([[14, 17], [19, 22], [28, 33], [43, 49], [57, 65], [71, 81], [86, 97]]);
  });
  it('a 60-minute beginner session is on target with every part counted', () => {
    const w = full();
    expect(w.inRange).toBe(true);
    for (const part of ['warm', 'work', 'rest', 'setup', 'change', 'cardio', 'cool'] as const) expect(w.breakdown[part], part).toBeGreaterThan(0);
    expect(w.strengthMinutes + w.cardioMinutes + (w.breakdown.warm + w.breakdown.cool) / 60).toBeCloseTo(totalSeconds(w.breakdown) / 60);
  });
  it('counts sides, and no rest after the last set', () => {
    const e = exerciseBySlug.get('dumbbell_row')!;
    const one = timeOf([{ e, range: [10, 10], rest: 90, sets: 1 }], 60, 0);
    expect(one.rest).toBe(0);
    expect(one.work).toBe(70);
    expect(timeOf([{ e, range: [10, 10], rest: 90, sets: 3 }], 60, 0).rest).toBe(180);
  });
  it('refuses 90 minutes for a beginner with a reason and lengths that work', () => {
    const w = full(person(), empty(), MONDAY, { minutes: 90 });
    expect(w.inRange).toBe(false);
    expect(w.reason).toMatch(/enough for one session/);
    expect(w.alternatives[0]!.minutes).toBeLessThan(90);
  });
  it('learns your pace from three complete workouts, within limits, and still hits the target', () => {
    const log = empty();
    const p = person();
    live(p, log, MONDAY, 1, { pace: 1.2 });
    expect(timingFactor(log.workouts, log.items, log.sets)).toBeCloseTo(1.2, 1);
    const w = full(p, log, addDays(MONDAY, 7));
    expect(w.inRange).toBe(true);
    expect(totalSeconds(w.breakdown)).toBeCloseTo(totalSeconds(scaled(w.estimate, 1.2)), -1);
    const slow = empty();
    live(p, slow, MONDAY, 1, { pace: 2 });
    expect(timingFactor(slow.workouts, slow.items, slow.sets)).toBe(1.25);
  });
});

describe('17: nutrition', () => {
  const base: TargetInput = { kg: 120, heightCm: 175, age: 30, sex: 'male', activity: 'light', goals: ['lose_fat'], targetKg: 80 };
  it('never plans more than 500 kcal below maintenance, at any size', () => {
    for (let kg = 45; kg <= 250; kg += 5) for (const pace of ['gentle', 'moderate'] as const) for (const sex of ['male', 'female', null] as const) {
      expect(estimateTargets({ ...base, kg, pace, sex, targetKg: 40 })!.deficit).toBeLessThanOrEqual(pace === 'gentle' ? 250 : 500);
    }
  });
  it('protein follows an adjusted weight above BMI 25, says so, and never dips as weight rises', () => {
    const t = estimateTargets(base)!;
    expect(t.protein).toBeGreaterThanOrEqual(130);
    expect(t.protein).toBeLessThan(120 * 1.6);
    expect(t.proteinReason).toMatch(/adjusted weight/);
    expect(estimateTargets({ ...base, kg: 70 })!.proteinReason).toMatch(/actual weight/);
    let last = 0;
    for (let kg = 50; kg <= 200; kg++) {
      const g = estimateTargets({ ...base, kg })!.protein!;
      expect(g).toBeGreaterThanOrEqual(last);
      last = g;
    }
  });
  it('holds back where a professional should decide', () => {
    for (const flag of ['pregnant', 'eating_disorder'] as const) expect(estimateTargets({ ...base, flags: [flag] })).toMatchObject({ deficit: 0, goal: 'steady' });
    expect(estimateTargets({ ...base, flags: ['kidney'] })!.protein).toBeNull();
    expect(estimateTargets({ ...base, flags: ['diabetes_medicine'] })!.cautions).toHaveLength(1);
  });
  const today = '2026-12-21';
  const input = (kgPerWeek: number, over = {}) => {
    const targets = estimateTargets(base)!;
    return {
      points: Array.from({ length: 14 }, (_, i) => ({ date: addDays(today, -26 + i * 2), kg: 120 + (kgPerWeek / 7) * (i * 2) })),
      foodDays: Array.from({ length: 20 }, (_, i) => addDays(today, -i)), today, targets, kg: 120, floor: 1500, adjustment: 0, reviewedOn: null, ...over,
    };
  };
  it('suggests small changes from a trend, never from a few weigh-ins', () => {
    expect(suggestCalories(input(0))).toMatchObject({ delta: -100 });
    expect(suggestCalories(input(-0.45))).toBeNull();
    expect(suggestCalories(input(-1.5))).toMatchObject({ delta: 150 });
    expect(suggestCalories({ ...input(0), points: input(0).points.slice(-5) })).toMatchObject({ delta: null });
    expect(suggestCalories({ ...input(0), foodDays: [today] })).toMatchObject({ delta: null });
    expect(suggestCalories(input(0, { reviewedOn: addDays(today, -10) }))).toMatchObject({ delta: null });
    expect(suggestCalories(input(0, { adjustment: -300 }))).toBeNull();
    const spike = input(-0.45);
    spike.points[13]!.kg += 2; // one salty dinner
    expect(suggestCalories(spike)?.delta ?? 0).toBeGreaterThanOrEqual(-100);
  });
});

describe('18: says when back training is not possible', () => {
  it('without equipment, but not with a band', () => {
    expect(full(person({ equipment: [] })).notes.join()).toMatch(/nothing to pull/);
    expect(full(person({ equipment: ['bands'] })).notes.join()).not.toMatch(/nothing to pull/);
  });
});

describe('whole training blocks', () => {
  const CASES = [
    ['beginner, dumbbells, 3 days', person()],
    ['beginner, nothing, every day', person({ equipment: [], workout_days: [0, 1, 2, 3, 4, 5, 6] })],
    ['intermediate, 4 days', person({ fitness_level: 'intermediate', workout_days: [1, 2, 4, 5] })],
    ['intermediate, muscle groups', person({ fitness_level: 'intermediate', split: 'muscle_group', workout_days: [1, 2, 4, 5], equipment: ['dumbbells', 'bench', 'bands'] })],
    ['advanced, every day, gym', person({ fitness_level: 'advanced', training_mode: 'gym', workout_days: [0, 1, 2, 3, 4, 5, 6] })],
    ['advanced, push pull legs', person({ fitness_level: 'advanced', split: 'push_pull_legs', workout_days: [1, 2, 3, 4, 5] })],
  ] as const;
  it.each(CASES)('%s: weekly volume, rest and time stay sensible for twelve weeks', (name, p) => {
    const log = empty();
    const weeks = live(p, log, MONDAY, 12, (w) => (w % 5 === 4 ? { reps: (low) => low } : TOP));
    const history = performanceHistory(log.workouts, log.items, log.sets);
    weeks.forEach(({ plans, state }, w) => {
      expect(plans.length).toBeLessThanOrEqual(state.hardDays);
      expect(plans.length).toBeGreaterThan(1);
      const volume = weeklySets(history, addDays(MONDAY, w * 7 + 6));
      for (const [muscle, sets] of volume) expect(sets, `week ${w + 1} ${muscle}`).toBeLessThanOrEqual(24);
      for (const m of ['quads', 'chest', 'back']) if (w > 2 && name !== 'beginner, nothing, every day') expect(volume.get(m) ?? 0, `week ${w + 1} ${m}`).toBeGreaterThanOrEqual(4);
      for (const { plan } of plans) expect(plan.inRange || !!plan.reason).toBe(true);
    });
  });
  it('explains why a split was changed', () => {
    const c = planContext(person({ split: 'push_pull_legs' }), []);
    expect(weekPlan(c)).toMatchObject({ split: 'full_body' });
    expect(weekPlan(c).note).toMatch(/more often/);
  });
});
