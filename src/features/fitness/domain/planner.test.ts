import { describe, expect, it } from 'vitest';
import { addDays, weekday } from './dates';
import { exerciseBySlug, EXERCISES } from './exercises';
import { avoidedTags, BODY_AREAS, limitationProblem, STRESS_TAGS } from './limitations';
import { allowed, buildWorkout, focusSequence, planContext, prescribe, schedule, stepWeight, substitutes, type PlanContext } from './planner';
import type { Performance } from './session';
import type { FitnessProfile, Focus, Limitation, TrainingMode, Workout } from './types';

const profile: FitnessProfile = {
  id: 'p', height_cm: 175, target_weight_kg: 70, start_weight_kg: 80, goals: ['build_muscle'], fitness_level: 'beginner', workout_location: 'home',
  equipment: ['dumbbells'], dumbbell_weights_kg: [5, 7.5, 10], workout_space: 'standard', preferred_minutes: 40, workout_days: [1, 3, 5], training_mode: 'home',
  split: 'auto', diet_preferences: [], daily_step_target: 8000, unit_system: 'metric', sex: null, activity_level: 'light', calorie_target: null, protein_target_g: null, setup_completed_at: 'x',
};
const TODAY = '2026-12-21'; // a Monday
const limit = (body_area: string, over: Partial<Limitation> = {}): Limitation => ({ id: body_area, body_area, description: null, severity: 'mild', avoid_tags: [], active: true, ...over });
const ctx = (over: Partial<PlanContext> = {}): PlanContext => ({ ...planContext(profile, []), ...over });
const MODES: TrainingMode[] = ['home', 'gym', 'dumbbell', 'bodyweight'];
const FOCUSES: Focus[] = ['full_a', 'full_b', 'upper', 'lower', 'push', 'pull', 'legs', 'recovery'];
const perf = (reps: number, weight: number | null, sets = 3, date = '2026-12-18'): Performance => ({ date, targetSets: 3, sets: Array.from({ length: sets }, () => ({ reps, weight, seconds: null })) });

describe('exercise library', () => {
  it('has unique ids, instructions and only known tags', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect(e.steps.length, e.slug).toBeGreaterThanOrEqual(2);
      e.stress.forEach((t) => expect(Object.keys(STRESS_TAGS)).toContain(t));
      if (e.next) expect(exerciseBySlug.has(e.next), e.slug).toBe(true);
      expect(e.range[0]).toBeLessThan(e.range[1]);
    }
  });

  it('tags obvious stresses (catches a missing safety tag)', () => {
    for (const e of EXERCISES) {
      if (['squat', 'lunge'].includes(e.pattern)) expect(e.stress, e.slug).toContain('knee');
      if (e.pattern.startsWith('push') || e.pattern.startsWith('pull')) expect(e.stress, e.slug).toContain('shoulder');
      if (e.pattern.startsWith('push') || ['biceps', 'triceps'].includes(e.pattern)) expect(e.stress, e.slug).toEqual(expect.arrayContaining(['elbow', 'wrist']));
      if (['push_v', 'pull_v'].includes(e.pattern)) expect(e.stress, e.slug).toContain('overhead');
      if (e.pattern === 'calf') expect(e.stress, e.slug).toContain('ankle');
    }
  });
});

describe('limitations are never violated', () => {
  it('in any plan or substitute, for every area, mode, focus and level', () => {
    for (const area of BODY_AREAS.filter((a) => a.id !== 'other')) {
      for (const severity of ['mild', 'severe'] as const) {
        for (const mode of MODES) {
          for (const fitness_level of ['beginner', 'advanced'] as const) {
            const c = planContext({ ...profile, fitness_level, equipment: ['dumbbells', 'bench', 'bands', 'pullup_bar'] }, [limit(area.id, { severity })], { mode });
            const banned = [...area.avoid, ...(severity === 'severe' ? ['impact', 'high_exertion'] : [])];
            for (const focus of FOCUSES) {
              const w = buildWorkout(focus, c, new Map(), TODAY);
              for (const i of w.items) {
                expect(i.exercise.stress.filter((t) => banned.includes(t)), `${area.id} ${mode} ${focus} ${i.exercise.slug}`).toEqual([]);
              }
            }
            for (const e of EXERCISES) for (const s of substitutes(e, c, new Set())) expect(s.stress.some((t) => banned.includes(t))).toBe(false);
          }
        }
      }
    }
  });

  it('does not sneak a harder version past the filter', () => {
    const c = planContext({ ...profile, training_mode: 'bodyweight' }, [limit('lower_back')]);
    const bridge = exerciseBySlug.get('glute_bridge')!;
    const w = buildWorkout('lower', c, new Map([[bridge.id, [perf(30, null)]]]), TODAY);
    expect(w.items.map((i) => i.exercise.slug)).not.toContain('single_leg_bridge');
  });

  it('leaves out the slot when nothing is safe, instead of forcing something', () => {
    const c = planContext({ ...profile, training_mode: 'bodyweight' }, [limit('shoulder'), limit('elbow'), limit('wrist')]);
    expect(buildWorkout('push', c, new Map(), TODAY).items.every((i) => ['dead_bug', 'heel_taps', 'crunch'].includes(i.exercise.slug))).toBe(true);
  });

  it('ignores healed ones, and adds the area tags even if the row lacks them', () => {
    expect(avoidedTags([limit('knee', { active: false })]).size).toBe(0);
    expect([...avoidedTags([limit('knee')])]).toEqual(expect.arrayContaining(['knee', 'impact']));
  });

  it('needs a movement for "something else"', () => {
    expect(limitationProblem('other', [])).not.toBeNull();
    expect(limitationProblem('other', ['knee'])).toBeNull();
  });
});

describe('equipment and space', () => {
  it('only uses what the mode allows', () => {
    for (const focus of FOCUSES) {
      expect(buildWorkout(focus, planContext(profile, [], { mode: 'bodyweight' }), new Map(), TODAY).items.every((i) => i.exercise.needs.length === 0)).toBe(true);
      expect(buildWorkout(focus, planContext(profile, [], { mode: 'dumbbell' }), new Map(), TODAY).items.every((i) => i.exercise.needs.every((n) => n === 'dumbbells'))).toBe(true);
    }
  });
  it('skips jumping in a small room', () => {
    expect(allowed(exerciseBySlug.get('jumping_jacks')!, ctx({ space: 'compact' }))).toBe(false);
  });
});

describe('schedule', () => {
  const done = (planned_for: string, focus: Focus, status: Workout['status'] = 'completed'): Workout => ({ id: planned_for, title: '', focus, mode: 'home', planned_for, status, started_at: null, completed_at: null, paused_at: null, paused_seconds: 0, est_minutes: 30 });

  it('uses only the chosen days and rotates the split', () => {
    const s = schedule(TODAY, ctx(), []);
    expect(s.map((d) => weekday(d.date))).toEqual([1, 3, 5]);
    expect(s.map((d) => d.focus)).toEqual(['full_a', 'full_b', 'full_a']);
  });
  it('continues from the last completed session and ignores a missed one', () => {
    expect(schedule(TODAY, ctx(), [done('2026-12-16', 'full_a'), done('2026-12-18', 'full_b', 'planned')])[0]!.focus).toBe('full_b');
  });
  it('never replaces an existing workout', () => {
    expect(schedule(TODAY, ctx(), [done(TODAY, 'full_a', 'planned')]).map((d) => d.date)).not.toContain(TODAY);
  });
  it('gives at least one recovery day a week even when every day is chosen', () => {
    for (const split of ['auto', 'full_body', 'upper_lower', 'push_pull_legs'] as const) {
      const s = schedule(TODAY, ctx({ days: [0, 1, 2, 3, 4, 5, 6], split, level: 'advanced' }), [], 28);
      for (let i = 0; i + 7 <= 28; i++) {
        const week = s.filter((d) => d.date >= addDays(TODAY, i) && d.date < addDays(TODAY, i + 7));
        expect(week.some((d) => d.focus === 'recovery'), split).toBe(true);
      }
    }
  });
  it('never puts full-body days back to back', () => {
    const s = schedule(TODAY, ctx({ days: [1, 2, 3, 4, 5], split: 'full_body' }), [], 14);
    s.forEach((d, i) => { if (i && d.focus !== 'recovery' && s[i - 1]!.date === addDays(d.date, -1)) expect(s[i - 1]!.focus).toBe('recovery'); });
  });
  it('picks a split from the number of days', () => {
    expect(focusSequence('auto', [1, 3, 5], 'beginner')[0]).toBe('full_a');
    expect(focusSequence('auto', [1, 2, 4, 5], 'beginner')[0]).toBe('upper');
    expect(focusSequence('auto', [1, 2, 3, 4, 5], 'intermediate')[0]).toBe('push');
  });
});

describe('duration', () => {
  it('fits the requested time and has no duplicates', () => {
    for (const minutes of [15, 20, 30, 45, 60, 90]) for (const mode of MODES) for (const focus of FOCUSES) {
      const w = buildWorkout(focus, planContext(profile, [], { mode, minutes }), new Map(), TODAY);
      expect(w.items.length, `${focus} ${mode} ${minutes}`).toBeGreaterThan(0);
      expect(w.minutes, `${focus} ${mode} ${minutes}`).toBeLessThanOrEqual(minutes);
      expect(new Set(w.items.map((i) => i.exercise.id)).size).toBe(w.items.length);
    }
  });
  it('is deterministic', () => {
    expect(buildWorkout('full_a', ctx(), new Map(), TODAY)).toEqual(buildWorkout('full_a', ctx(), new Map(), TODAY));
  });
});

describe('progressive overload', () => {
  const press = exerciseBySlug.get('dumbbell_floor_press')!;
  it('starts without inventing a weight', () => expect(prescribe(press, ctx(), []).weight).toBeNull());
  it('adds weight only when every set hit the top', () => {
    expect(prescribe(press, ctx({ dumbbells: [10, 12] }), [perf(12, 10)]).weight).toBe(12);
    expect(prescribe(press, ctx({ dumbbells: [10, 12] }), [perf(11, 10)]).weight).toBe(10);
    expect(prescribe(press, ctx({ dumbbells: [10, 12] }), [perf(12, 10, 2)]).weight).toBe(10); // a set was missed
  });
  it('asks for extra repetitions before a big jump between dumbbells', () => {
    const c = ctx({ dumbbells: [5, 10] });
    expect(prescribe(press, c, [perf(12, 5)])).toMatchObject({ weight: 5, range: [8, 15] });
    expect(prescribe(press, c, [perf(15, 5)]).weight).toBe(10);
  });
  it('drops one step after two hard sessions, not one', () => {
    const c = ctx({ dumbbells: [7.5, 10] });
    expect(prescribe(press, c, [perf(6, 10)]).weight).toBe(10);
    expect(prescribe(press, c, [perf(6, 10), perf(6, 10)]).weight).toBe(7.5);
  });
  it('only suggests weights that exist', () => {
    expect(stepWeight(10, press, [5, 7.5, 10], 1)).toBeNull();
    expect(prescribe(press, ctx(), [perf(12, 10)]).weight).toBe(10);
  });
  it('moves bodyweight work up through reps or a harder version', () => {
    const squat = exerciseBySlug.get('bodyweight_squat')!;
    expect(prescribe(squat, ctx(), [perf(20, null)]).range).toEqual([20, 25]);
    const w = buildWorkout('lower', planContext(profile, [], { mode: 'bodyweight' }), new Map([[squat.id, [perf(20, null)]]]), TODAY);
    expect(w.items[0]!.exercise.slug).toBe('tempo_squat');
  });
});
