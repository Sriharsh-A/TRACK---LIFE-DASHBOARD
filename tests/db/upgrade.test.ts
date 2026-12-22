import { beforeAll, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { exerciseBySlug } from '@/features/fitness/domain/exercises';
import { asRole, createTestDb, migrate, OWNER } from './harness';

/** The database as it is before this update, with a profile and a finished workout in it. */
const UPDATE = '20261222';
const W = '33333333-3333-4333-8333-333333333333';
const I = '44444444-4444-4444-8444-444444444444';
const TABLES = ['fitness_profiles', 'physical_limitations', 'workouts', 'workout_exercises', 'workout_sets', 'body_metrics'];
const squat = exerciseBySlug.get('barbell_back_squat')!;
let db: PGlite;
let before: Record<string, Record<string, unknown>[]>;
const snapshot = async () => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await db.query<Record<string, unknown>>(`select * from public.${t} order by id`)).rows] as const)));

beforeAll(async () => {
  db = await createTestDb(UPDATE);
  await db.query(`insert into auth.users (id, email) values ($1, 'owner@example.test')`, [OWNER]);
  await asRole(db, 'authenticated', OWNER, async () => {
    await db.exec(`
      insert into public.fitness_profiles (height_cm, split, dumbbell_weights_kg) values (175, 'upper_lower', array[5, 7.5]);
      insert into public.physical_limitations (body_area, severity, avoid_tags) values ('knee', 'mild', array['knee']);
      insert into public.body_metrics (measured_on, weight_kg) values ('2026-12-01', 80);
      insert into public.workouts (id, title, status, focus, planned_for, started_at, completed_at) values ('${W}', 'Legs', 'completed', 'legs', '2026-12-01', '2026-12-01T10:00:00Z', '2026-12-01T10:40:00Z');
      insert into public.workout_exercises (id, workout_id, exercise_id, order_index, target_sets, target_reps, status) values ('${I}', '${W}', '${squat.id}', 0, 3, '8-12', 'done');
      insert into public.workout_sets (workout_exercise_id, set_number, reps, weight_kg) values ('${I}', 1, 8, 60), ('${I}', 2, 8, 62.5);`);
  });
  before = await snapshot();
  await migrate(db, { from: UPDATE });
});

it('keeps every profile, workout, set and record exactly as it was', async () => {
  const after = await snapshot();
  for (const t of TABLES) {
    expect(after[t], t).toHaveLength(before[t]!.length);
    after[t]!.forEach((row, i) => expect(row, t).toMatchObject(before[t]![i]!));
  }
  // Still linked to its exercise, which now says that it needs a rack.
  const linked = await db.query(`select x.slug, x.equipment, max(s.weight_kg)::float as best from public.workout_sets s join public.workout_exercises e on e.id = s.workout_exercise_id join public.exercise_library x on x.id = e.exercise_id group by 1, 2`);
  expect(linked.rows).toEqual([{ slug: 'barbell_back_squat', equipment: ['barbell', 'rack'], best: 62.5 }]);
  // Nothing is assumed about the new questions.
  expect(after.fitness_profiles![0]).toMatchObject({ health_flags: null, ability: {}, dumbbell_basis: null, plates: [] });
});

it('accepts what the new app writes, and refuses a clearance without a date', async () => {
  await asRole(db, 'authenticated', OWNER, async () => {
    await db.exec(`
      update public.fitness_profiles set split = 'muscle_group', health_flags = '{condition}', health_cleared_on = '2026-12-22', ability = '{"chair":"yes"}', dumbbell_count = 2, dumbbell_handle_kg = 1.5, barbell_kg = 6,
        plates = '[{"kg":1.25,"count":4}]', dumbbell_basis = 'total', deficit_pace = 'gentle', calorie_adjustment = -100, calorie_reviewed_on = '2026-12-22';
      insert into public.workouts (title, status, focus, planned_for, requested_minutes, plan_breakdown, readiness) values ('Chest', 'planned', 'chest', '2026-12-23', 60, '{"warm":360}', 'tired');
      update public.workout_exercises set reps_left = 0, feedback = '{pain,difficult}', pain_resolved_at = now(), progression = 'tempo', pair = 1;
      update public.workout_sets set weight_basis = 'each';
      update public.physical_limitations set cleared_tags = '{knee}', cleared_on = '2026-12-22';`);
    await expect(db.exec(`update public.physical_limitations set cleared_on = null`)).rejects.toThrow(/check constraint/);
    await expect(db.exec(`update public.fitness_profiles set calorie_adjustment = -900`)).rejects.toThrow(/check constraint/);
    await expect(db.exec(`update public.fitness_profiles set health_flags = '{weight}'`)).rejects.toThrow(/check constraint/);
  });
});
