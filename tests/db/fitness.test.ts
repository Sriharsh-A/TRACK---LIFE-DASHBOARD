import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { EXERCISES } from '@/features/fitness/domain/exercises';
import { asRole, createTestDb, INTRUDER, OWNER } from './harness';

let db: PGlite;
beforeAll(async () => {
  db = await createTestDb();
  await db.query(`insert into auth.users (id, email) values ($1, 'owner@example.test')`, [OWNER]);
});
const food = `insert into public.food_logs (eaten_on, meal, name, kcal, protein_g, value_source) values ('2026-12-21', 'lunch', 'Dal', 180, 10, 'estimate')`;

describe('fitness tables', () => {
  it('holds the same exercises, equipment and safety tags as the app', async () => {
    const r = await db.query<{ id: string; slug: string; equipment: string[]; tags: string[]; steps: string[]; user_id: string | null }>(
      `select id, slug, equipment, contraindication_tags as tags, instructions as steps, user_id from public.exercise_library order by slug`);
    expect(r.rows).toEqual([...EXERCISES].sort((a, b) => (a.slug < b.slug ? -1 : 1)).map((e) => ({ id: e.id, slug: e.slug, equipment: e.needs, tags: e.stress, steps: e.steps, user_id: null })));
  });

  it('keeps food logs private to the owner', async () => {
    await asRole(db, 'authenticated', OWNER, () => db.query(food));
    await asRole(db, 'authenticated', INTRUDER, async () => {
      expect((await db.query('select * from public.food_logs')).rows).toEqual([]);
      await expect(db.query(food)).rejects.toThrow();
    });
    await asRole(db, 'anon', null, async () => {
      for (const t of ['food_logs', 'custom_foods', 'exercise_library', 'fitness_profiles', 'body_metrics']) {
        await expect(db.query(`select * from public.${t}`)).rejects.toThrow(/permission denied/);
      }
    });
  });

  it('stamps inserts with server time, whatever the phone clock says', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      const r = await db.query<{ ok: boolean }>(`insert into public.body_metrics (measured_on, weight_kg, updated_at) values ('2026-12-21', 80, '2099-01-01') returning updated_at < now() + interval '1 minute' as ok`);
      expect(r.rows[0]!.ok).toBe(true);
    });
  });

  it('rejects impossible values', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      await expect(db.query(food.replace('180', '-1'))).rejects.toThrow(/check constraint/);
      await expect(db.query(food.replace(`'estimate'`, `'verified'`))).rejects.toThrow(/check constraint/);
      await expect(db.query(`insert into public.fitness_profiles (workout_days) values (array[7])`)).rejects.toThrow(/check constraint/);
    });
  });
});
