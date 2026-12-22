import { describe, expect, it } from 'vitest';
import { DURATIONS, rangeFor, totalSeconds } from '@/features/fitness/domain/duration';
import { buildWorkout, planContext, type PlanContext } from '@/features/fitness/domain/planner';
import type { Equipment, FitnessProfile, Focus, Limitation } from '@/features/fitness/domain/types';
import { person, setsIn } from './simulate';

/** Every supported length × training step × equipment × focus, with and without limitations. */
const FOCI: Focus[] = ['full_a', 'full_b', 'full_c', 'upper', 'lower', 'push', 'pull', 'legs', 'chest', 'back', 'shoulders'];
const GEAR: Record<string, Equipment[]> = {
  nothing: [], bands: ['bands'], dumbbells: ['dumbbells'], 'short barbell': ['barbell'], 'dumbbells and bench': ['dumbbells', 'bench'],
  'full home gym': ['dumbbells', 'bench', 'barbell', 'rack', 'bands', 'pullup_bar'], gym: [],
};
const limit = (body_area: string): Limitation => ({ id: body_area, body_area, description: null, severity: 'moderate', avoid_tags: [], active: true });
const LIMITS: Record<string, Limitation[]> = { none: [], knee: [limit('knee')], back: [limit('lower_back')], 'shoulder and wrist': [limit('shoulder'), limit('wrist')] };
const at = (p: FitnessProfile, step: number, minutes: number, gym: boolean, limits: Limitation[]): PlanContext => {
  const c = planContext(p, limits, { minutes, mode: gym ? 'gym' : 'home' });
  return { ...c, state: { ...c.state, step, level: (['beginner', 'intermediate', 'advanced'] as const)[Math.floor(step / 3)]!, stage: (step % 3) as 0 } };
};

describe.each(Object.keys(LIMITS))('limitations: %s', (name) => {
  it.each([...DURATIONS])('%i minutes is on target, or explained with an alternative', (minutes) => {
    const [low, high] = rangeFor(minutes);
    const wrong: string[] = [];
    let onTarget = 0;
    let total = 0;
    for (const [gear, equipment] of Object.entries(GEAR)) {
      for (let step = 0; step < 9; step++) {
        const c = at(person({ equipment }), step, minutes, gear === 'gym', LIMITS[name]!);
        for (const focus of FOCI) {
          const w = buildWorkout(focus, c, new Map(), '2026-12-21');
          const real = totalSeconds(w.breakdown) / 60;
          const id = `${gear}, step ${step}, ${focus}: ${real.toFixed(1)} min`;
          total++;
          if (w.inRange) onTarget++;
          if (w.inRange !== (real >= low - 1e-6 && real <= high + 1e-6 && setsIn(w) > 0)) wrong.push(`${id} says inRange ${w.inRange}`);
          if (!w.inRange) {
            if (!w.reason || !w.alternatives.length) wrong.push(`${id} has no explanation`);
            for (const a of w.alternatives) if (a.focus !== 'recovery' && !buildWorkout(a.focus, { ...c, minutes: a.minutes }, new Map(), '2026-12-21').inRange) wrong.push(`${id}: ${a.label} does not work either`);
          }
          const ids = w.items.map((i) => i.exercise.id);
          if (new Set(ids).size !== ids.length) wrong.push(`${id} repeats an exercise`);
          for (const i of w.items) {
            const e = i.exercise;
            if (e.stress.some((t) => c.avoid.has(t))) wrong.push(`${id}: ${e.slug} loads a limitation`);
            if (!e.needs.every((n) => c.equipment.has(n))) wrong.push(`${id}: ${e.slug} needs missing equipment`);
            if (e.slug === 'jumping_jacks') wrong.push(`${id}: jumping`);
            // No padding: rest never above the plan for its kind, few sets of the same thing.
            if (i.rest > 150 || i.sets > 4) wrong.push(`${id}: ${e.slug} ${i.sets} sets, rest ${i.rest}`);
          }
          if (setsIn(w) > [12, 15, 18, 18, 20, 22, 22, 24, 26][step]!) wrong.push(`${id}: ${setsIn(w)} sets`);
          if (setsIn(w) && w.cardioMinutes > minutes / 3 + 1) wrong.push(`${id}: ${w.cardioMinutes} min cardio`);
        }
      }
    }
    expect(wrong.slice(0, 10)).toEqual([]);
    // Up to an hour nearly everything fits. Longer sessions are refused on purpose where they would be padding.
    if (name === 'none') expect(onTarget / total).toBeGreaterThan(minutes <= 45 ? 0.95 : minutes === 60 ? 0.85 : 0.2);
  });
});
