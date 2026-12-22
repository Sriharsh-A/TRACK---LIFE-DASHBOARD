import { expect, it } from 'vitest';
import { asRole, createTestDb, migrate, OWNER } from '../db/harness';

/** The database as it is after Phase 2, with rows in every table that Career changes. */
const UPDATE = '20261223';
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TABLES = ['workouts', 'career_goals', 'skills', 'learning_modules', 'skill_assessments', 'study_sessions', 'projects', 'resumes', 'applications', 'interviews'];

it('adds Career without touching a single saved row', async () => {
  const db = await createTestDb(UPDATE);
  await db.query(`insert into auth.users (id, email) values ($1, 'owner@example.test')`, [OWNER]);
  await asRole(db, 'authenticated', OWNER, async () => {
    await db.exec(`
      insert into public.workouts (title, status, focus, planned_for) values ('Legs', 'planned', 'legs', '2030-01-01');
      insert into public.career_goals (title, goal_type, target_date) values ('Internship', 'internship', '2030-06-01');
      insert into public.skills (id, name) values ('${uuid(1)}', 'SQL');
      insert into public.learning_modules (skill_id, title) values ('${uuid(1)}', 'Joins');
      insert into public.skill_assessments (skill_id, score, max_score) values ('${uuid(1)}', 3, 4);
      insert into public.study_sessions (skill_id, started_at, minutes) values ('${uuid(1)}', '2030-01-01T10:00:00Z', 30);
      insert into public.projects (title, status) values ('Sales', 'published');
      insert into public.resumes (version_label, is_current) values ('v1', true);
      insert into public.applications (id, company, role_title, application_type) values ('${uuid(2)}', 'Example Ltd', 'Analyst', 'job');
      insert into public.interviews (application_id, scheduled_at) values ('${uuid(2)}', '2030-02-01T10:00:00Z');`);
  });
  const snapshot = async () => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await db.query<Record<string, unknown>>(`select * from public.${t} order by id`)).rows] as const)));
  const before = await snapshot();
  await migrate(db, { from: UPDATE });
  const after = await snapshot();
  for (const t of TABLES) {
    expect(after[t], t).toHaveLength(1);
    expect(after[t]![0], t).toMatchObject(before[t]![0]!);
  }
  expect(after.projects![0]).toMatchObject({ milestones: [], template_slug: null });
  await asRole(db, 'authenticated', OWNER, () => expect(db.exec(`update public.resumes set link = 'javascript:alert(1)'`)).rejects.toThrow(/check constraint/));
  await db.close();
});
