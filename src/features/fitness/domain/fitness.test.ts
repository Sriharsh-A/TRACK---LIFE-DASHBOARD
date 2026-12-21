import { describe, expect, it } from 'vitest';
import { milestones, minHealthyWeight, targetProgress, tooFast, weeklyAverages, weeklyTrend } from './body';
import { addDays, ageOn, dateKey, daysBetween, parseDate, weekStart } from './dates';
import { COMMON_FOODS, dayTotals, foodProblem, foodsFor } from './foods';
import { clock, elapsedSeconds, parseTarget, performanceHistory, summarise, weekConsistency } from './session';
import { stepsByDay } from './steps';
import { calorieFloor, estimateTargets, type TargetInput } from './targets';
import type { FoodLog, Workout, WorkoutExercise, WorkoutSet } from './types';
import { cmToFeet, feetToCm, fromDisplayWeight, parseNumber, toDisplayWeight } from './units';

const TODAY = '2026-12-21';

describe('dates and units', () => {
  it('handles local dates, weeks and birthdays', () => {
    expect(dateKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(weekStart('2026-12-27')).toBe(TODAY); // Sunday belongs to Monday's week
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-01', '2026-11-30')).toBe(274);
    expect(ageOn('2000-12-22', TODAY)).toBe(25);
    expect(ageOn('2000-12-21', TODAY)).toBe(26);
    expect(parseDate('31', '02', '2000', TODAY)).toBeNull();
    expect(parseDate('9', '2', '2000', TODAY)).toBe('2000-02-09');
    expect(parseDate('1', '1', '2030', TODAY)).toBeNull();
  });
  it('round-trips imperial values', () => {
    for (let lb = 80; lb < 400; lb += 0.5) expect(toDisplayWeight(fromDisplayWeight(lb, 'imperial'), 'imperial')).toBe(lb);
    for (let i = 48; i < 84; i++) expect(cmToFeet(feetToCm(Math.floor(i / 12), i % 12))).toEqual({ feet: Math.floor(i / 12), inches: i % 12 });
    expect(parseNumber('72,5')).toBe(72.5);
    ['', '-5', 'abc', '1e3', '7.2.1'].forEach((t) => expect(parseNumber(t)).toBeNull());
  });
});

describe('calorie and protein targets', () => {
  const base: TargetInput = { kg: 80, heightCm: 175, age: 30, sex: 'male', activity: 'light', goals: ['lose_fat'], targetKg: 70 };
  it('matches Mifflin-St Jeor by hand', () => {
    // 800 + 1093.75 - 150 + 5 = 1748.75; x1.375 = 2404.5; deficit 440
    expect(estimateTargets(base)).toMatchObject({ maintenance: 2400, calories: 1960, protein: 125 });
  });
  it('never goes under the floor or 20% below maintenance', () => {
    for (let kg = 40; kg <= 180; kg += 5) for (const sex of ['male', 'female', null] as const) for (const activity of ['sedentary', 'active'] as const) {
      const t = estimateTargets({ ...base, kg, sex, activity, targetKg: 38 })!;
      expect(t.calories).toBeGreaterThanOrEqual(calorieFloor(sex));
      expect(t.calories).toBeGreaterThanOrEqual(t.maintenance * 0.8 - 10);
    }
  });
  it('suggests no deficit when underweight and nothing under 18', () => {
    const t = estimateTargets({ ...base, kg: 55, targetKg: 50 })!;
    expect(t.calories).toBe(t.maintenance);
    expect(estimateTargets({ ...base, age: 17 })).toBeNull();
  });
});

describe('weight', () => {
  it('averages weeks and needs enough data for a trend', () => {
    expect(weeklyAverages([{ date: '2026-12-14', kg: 80 }, { date: '2026-12-20', kg: 79 }, { date: TODAY, kg: 78 }])).toEqual([{ week: '2026-12-14', kg: 79.5, entries: 2 }, { week: TODAY, kg: 78, entries: 1 }]);
    expect(weeklyTrend([{ date: '2026-12-20', kg: 80 }, { date: TODAY, kg: 78 }], TODAY)).toBeNull();
    const points = Array.from({ length: 15 }, (_, i) => ({ date: addDays(TODAY, i - 14), kg: 80 - i / 7 }));
    expect(weeklyTrend(points, TODAY)).toBe(-1);
    expect(tooFast(-0.8, 80)).toBe(false);
    expect(tooFast(-1, 80)).toBe(true);
  });
  it('measures progress in both directions', () => {
    expect(targetProgress(80, 75, 70)).toBe(0.5);
    expect(targetProgress(80, 82, 70)).toBe(0);
    expect(targetProgress(60, 63, 66)).toBe(0.5);
  });
  it('dates milestones no faster than 0.5% a week', () => {
    const m = milestones(80, 78, 70, TODAY);
    expect(m.map((x) => x.kg)).toEqual([78, 76, 74, 72, 70]);
    expect(m[0]!.reached).toBe(true);
    for (const x of m.slice(1)) expect((78 - x.kg) / (daysBetween(TODAY, x.by) / 7)).toBeLessThanOrEqual(78 * 0.005 + 1e-9);
    expect(minHealthyWeight(175)).toBe(56.7);
  });
});

describe('workout sessions', () => {
  const w: Workout = { id: 'w', title: '', focus: 'full_a', mode: 'home', planned_for: TODAY, status: 'completed', started_at: '2026-12-21T10:00:00Z', completed_at: '2026-12-21T10:40:00Z', paused_at: null, paused_seconds: 300, est_minutes: 40 };
  const item: WorkoutExercise = { id: 'i', workout_id: 'w', exercise_id: 'e', order_index: 0, target_sets: 2, target_reps: '8-12', target_rest_seconds: 60, target_weight_kg: 10, note: null, status: 'done', replaced_by_exercise_id: null };
  const set = (n: number, reps: number, weight_kg: number | null): WorkoutSet => ({ id: `s${n}`, workout_exercise_id: 'i', set_number: n, reps, weight_kg, duration_seconds: null });
  it('leaves pauses out of the time', () => {
    expect(elapsedSeconds(w, 0)).toBe(2100);
    expect(elapsedSeconds({ ...w, completed_at: null, paused_at: '2026-12-21T10:10:00Z', paused_seconds: 60 }, Date.parse('2026-12-21T12:00:00Z'))).toBe(540);
    expect(clock(3725)).toBe('1:02:05');
    expect(clock(65)).toBe('1:05');
  });
  it('builds history from finished workouts only', () => {
    expect(performanceHistory([w], [item], [set(2, 8, 10), set(1, 10, 10)]).get('e')![0]!.sets.map((s) => s.reps)).toEqual([10, 8]);
    expect(performanceHistory([{ ...w, status: 'in_progress' }], [item], [set(1, 10, 10)]).size).toBe(0);
  });
  it('summarises volume and only claims a best against earlier data', () => {
    expect(summarise([item], [set(1, 10, 10), set(2, 8, 10)], new Map())).toEqual({ sets: 2, exercises: 1, volumeKg: 180, bests: [] });
    const earlier = new Map([['e', [{ date: '', targetSets: 1, sets: [{ reps: 8, weight: 7.5, seconds: null }] }]]]);
    expect(summarise([item], [set(1, 10, 10)], earlier).bests).toEqual(['e']);
  });
  it('reports the week truthfully', () => {
    const c = weekConsistency([w, { ...w, id: 'x', planned_for: '2026-12-22', status: 'planned' }], '2026-12-23');
    expect(c).toMatchObject({ done: 1, planned: 2 });
    expect(c.days.slice(0, 3).map((d) => d.state)).toEqual(['done', 'missed', 'rest']);
  });
  it('reads targets', () => {
    expect(parseTarget('20-45s')).toEqual({ low: 20, high: 45, timed: true });
    expect(parseTarget('soon')).toBeNull();
  });
});

describe('steps', () => {
  it('uses the de-duplicated total and never adds up apps', () => {
    const r = stepsByDay([{ startTime: '2026-12-21T00:00:00', result: { COUNT_TOTAL: 5000, dataOrigins: ['a', 'b'] } }]);
    expect(r).toEqual({ days: [{ date: TODAY, steps: 5000 }], sources: ['a', 'b'] });
  });
  it('treats a day without a source as unknown, not zero', () => {
    expect(stepsByDay([{ startTime: '2026-12-20T00:00:00', result: { COUNT_TOTAL: 0, dataOrigins: [] } }]).days).toEqual([]);
  });
});

describe('food', () => {
  it('has plausible common foods', () => {
    for (const f of COMMON_FOODS) expect(foodProblem(f.name, f.kcal, f.protein_g), f.name).toBeNull();
    expect(new Set(COMMON_FOODS.map((f) => f.name)).size).toBe(COMMON_FOODS.length);
  });
  it('respects the diet', () => {
    expect(foodsFor(['vegetarian']).some((f) => f.kind === 'egg' || f.kind === 'non_veg')).toBe(false);
    expect(foodsFor(['vegan']).every((f) => f.kind === 'vegan')).toBe(true);
    expect(foodsFor([])).toHaveLength(COMMON_FOODS.length);
  });
  it('totals the day and separates labels from estimates', () => {
    const log = (over: Partial<FoodLog>): FoodLog => ({ id: '1', name: 'x', serving: '', kcal: 100, protein_g: 5, value_source: 'estimate', eaten_on: TODAY, meal: 'lunch', quantity: 1, ...over });
    expect(dayTotals([log({ quantity: 1.5 }), log({ value_source: 'label', kcal: 50 }), log({ eaten_on: '2026-12-20' })], TODAY)).toEqual({ kcal: 200, protein: 13, labelShare: 0.25 });
    expect(dayTotals([], TODAY).labelShare).toBeNull();
  });
  it('catches impossible entries', () => {
    expect(foodProblem('Bar', 100, 90)).not.toBeNull();
    expect(foodProblem('Bar', null, 1)).not.toBeNull();
  });
});
