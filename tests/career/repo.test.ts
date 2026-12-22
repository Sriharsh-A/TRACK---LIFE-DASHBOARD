import type { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as device from '../auth/device';
import { factoryReset, killApp, setOnline } from '../auth/device';
import { asRole, createTestDb, INTRUDER, OWNER } from '../db/harness';
import { addDays, dateKey } from '@/features/fitness/domain/dates';
import { MODULES, SKILL_SLUGS, type SkillSlug } from '@/features/career/domain/curriculum';
import { readAll, initialForm } from '@/features/career/domain/setup';
import type { Application, Assessment, CareerGoal, CareerProfile, Interview, InterviewAnswer, ModuleRow, Project, Resume, RevisionCard, SkillRow, StudySession, StudyTask } from '@/features/career/domain/types';

vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) }, Platform: { OS: 'android' } }));
vi.mock('@react-native-community/netinfo', () => ({ default: device.netInfo }));
vi.mock('expo-crypto', () => device.expoCrypto);
vi.mock('expo-secure-store', () => device.secureStore);
vi.mock('expo-sqlite/kv-store', () => ({ default: device.prefs }));
vi.mock('expo-sqlite', () => device.expoSqlite);
vi.mock('@/data/encryptedStorage', () => ({ encryptedStorage: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }));

const TODAY = dateKey();
type Repo = typeof import('@/features/career/repo');
type Local = typeof import('@/data/local');
let repo: Repo;
let local: Local;
const levels = Object.fromEntries(SKILL_SLUGS.map((s) => [s, 0])) as Record<SkillSlug, number>;
const setup = (over = {}) => repo.saveSetup({ internship: addDays(TODAY, 120), job: addDays(TODAY, 300), minutes: [0, 60, 60, 60, 60, 60, 120], levels, apply_from: addDays(TODAY, 50), weekly_applications: 5, ...over });
const all = <T,>(t: string) => local.readCached<T>(t);
const learn = { key: 'learn:excel-tables', kind: 'learn', title: 'Tables', minutes: 30, skill: 'excel' as const };
const input = { company: 'Example Ltd', role_title: 'Analyst intern', application_type: 'internship' as const, source: null, job_url: null, location: null, contact: null, deadline_on: null, next_step: null, next_step_on: null, resume_id: null, notes: null };

beforeEach(async () => {
  factoryReset();
  setOnline(false); // everything here must work without internet
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://testproject.supabase.co');
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'k');
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Network request failed')));
  repo = await import('@/features/career/repo');
  local = await import('@/data/local');
  const { useAuth } = await import('@/stores/authStore');
  useAuth.setState({ status: 'signed-in', session: { user: { id: OWNER } } as never });
});
afterEach(() => {
  killApp();
  vi.resetModules();
});

describe('offline', () => {
  it('saves the setup once, and changes only what you change later', async () => {
    await Promise.all([setup(), setup()]);
    expect(await all('career_profiles')).toHaveLength(1);
    expect(await all('skills')).toHaveLength(SKILL_SLUGS.length);
    await repo.setPriority('sql', 'first');
    await repo.saveSetup({ internship: null, minutes: [0, 0, 0, 0, 0, 0, 300] });
    expect((await all<CareerGoal>('career_goals')).map((g) => g.goal_type)).toEqual(['job']);
    const [p] = await all<CareerProfile>('career_profiles');
    expect(p).toMatchObject({ weekly_applications: 5, started_on: TODAY, availability: [{ from: TODAY, minutes: [0, 0, 0, 0, 0, 0, 300] }] });
    expect((await all<SkillRow>('skills')).find((s) => s.slug === 'sql')).toMatchObject({ priority: 'first', current_level: 0 });
    await repo.saveSetup({ internship: addDays(TODAY, 90) });
    expect(await all('career_goals')).toHaveLength(2);
  });

  it('finishes a task once, with time and evidence, and can open it again', async () => {
    await setup();
    await Promise.all([repo.completeTask(learn, { minutes: 35 }, 'My notes'), repo.completeTask(learn, { minutes: 35 }, 'My notes')]);
    expect(await all<StudyTask>('study_tasks')).toMatchObject([{ status: 'done', completed_on: TODAY, evidence: 'My notes' }]);
    expect(await all<StudySession>('study_sessions')).toMatchObject([{ minutes: 35, studied_on: TODAY, task_key: learn.key }]);
    await repo.reopenTask(learn.key);
    expect(await all<StudyTask>('study_tasks')).toMatchObject([{ status: 'planned', completed_on: null }]);
    expect(await all('study_sessions')).toHaveLength(1);
  });

  it('starts and finishes a project through its milestones', async () => {
    await setup();
    const steps = (await import('@/features/career/domain/projects')).templateBySlug.get('retail-excel')!.milestones;
    for (const m of steps) await repo.completeTask({ key: `project:retail-excel:${m.key}`, kind: 'milestone', title: m.title, minutes: m.minutes, skill: 'excel' }, { minutes: 10 });
    expect(await all<Project>('projects')).toMatchObject([{ template_slug: 'retail-excel', status: 'completed', completed_on: TODAY }]);
    await repo.reopenTask('project:retail-excel:publish');
    const [p] = await all<Project>('projects');
    expect(p).toMatchObject({ status: 'in_progress', completed_on: null });
    expect(p!.milestones.filter((m) => !m.done_on)).toHaveLength(1);
  });

  it('records what you know from a skill test, and each module of a review', async () => {
    await setup();
    await repo.saveTest({ kind: 'placement', skill: 'excel', minutes: 5, answers: [{ module: 'excel-tables', right: true }, { module: 'excel-pivot', right: false }] });
    expect((await all<ModuleRow>('learning_modules')).map((m) => [m.slug, m.known_source])).toEqual([['excel-tables', 'assessment']]);
    await repo.saveTest({ kind: 'review', skill: 'excel', minutes: 4, answers: [{ module: 'excel-tables', right: true }, { module: 'sql-joins', right: false }] });
    expect((await all<Assessment>('skill_assessments')).filter((a) => a.kind === 'review').map((a) => [a.module_slug, a.score]).sort()).toEqual([['excel-tables', 1], ['sql-joins', 0]]);
  });

  it('counts a card once a day', async () => {
    await repo.addCard('Margin?', 'Profit / revenue', 'business');
    const [card] = await all<RevisionCard>('revision_cards');
    await local.updateRow('revision_cards', card!.id, { due_on: TODAY });
    await Promise.all([repo.reviewCard(card!, true), repo.reviewCard(card!, true)]);
    expect(await all<RevisionCard>('revision_cards')).toMatchObject([{ box: 1, due_on: addDays(TODAY, 3) }]);
  });

  it('follows an application from saved to offer', async () => {
    const id = await repo.saveApplication(null, { ...input, status: 'saved' });
    await repo.moveApplication(id, 'applied');
    await repo.addInterview({ application_id: id, scheduled_at: new Date().toISOString(), round_name: 'HR', mode: 'Online' });
    await repo.saveApplication(id, { ...input, location: 'Pune', status: 'interview' });
    expect(await all<Application>('applications')).toMatchObject([{ status: 'interview', applied_on: TODAY, location: 'Pune', history: [{ status: 'saved' }, { status: 'applied' }, { status: 'interview' }] }]);
    await repo.deleteApplication(id);
    expect([await all('applications'), await all<Interview>('interviews')]).toEqual([[], []]);
  });

  it('keeps one current resume, and counts practice for a question', async () => {
    const first = await repo.addResume({ version_label: 'v1', target_role: null, link: null, notes: null });
    await repo.addResume({ version_label: 'v2', target_role: null, link: null, notes: null });
    await repo.useResume(first);
    expect((await all<Resume>('resumes')).filter((r) => r.is_current).map((r) => r.version_label)).toEqual(['v1']);
    const q = { slug: 'sql-joins', question: 'Explain joins', topic: 'sql' as const };
    await repo.saveAnswer(q, { answer: 'My points' });
    await repo.saveAnswer(q, { confidence: 2 });
    await repo.saveAnswer(q, { confidence: 3 });
    expect(await all<InterviewAnswer>('interview_answers')).toMatchObject([{ answer: 'My points', confidence: 3, practised: 2 }]);
  });
});

describe('upload', () => {
  /** What Supabase does with an upload: missing columns take their default, also on a row that exists. */
  const upload = async (db: PGlite) => {
    const { getDb } = await import('@/data/sqlite/db');
    const { createSqliteOutbox } = await import('@/data/sync/sqliteOutbox');
    const { pushOutbox } = await import('@/data/sync/engine');
    const run = async (sql: string, rows: unknown): Promise<{ code: string; message: string } | null> => {
      try {
        const r = await asRole(db, 'authenticated', OWNER, () => db.query(sql, [JSON.stringify(rows)]));
        return r.affectedRows ? null : { code: 'TRACK_NO_ROW', message: 'no row' };
      } catch (e) {
        return { code: (e as { code: string }).code, message: (e as Error).message };
      }
    };
    return pushOutbox(createSqliteOutbox(await getDb()), {
      upsert: (table, rows) => {
        const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
        return run(`insert into public.${table} (${cols}) select ${cols} from jsonb_populate_recordset(null::public.${table}, $1::text::jsonb) on conflict (id) do update set ${cols.map((c) => `${c} = excluded.${c}`)}`, rows);
      },
      update: (table, id, patch) => run(`update public.${table} t set ${Object.keys(patch).map((c) => `${c} = r.${c}`)} from jsonb_populate_record(null::public.${table}, $1::text::jsonb) r where t.id = '${id}'`, patch),
    }, { now: () => Date.now() + 1e9, batchSize: 5000 });
  };

  it('is accepted by the real database, completely, and stays private', async () => {
    const db = await createTestDb();
    await db.query(`insert into auth.users (id, email) values ($1, 'owner@example.test'), ($2, 'x@example.test')`, [OWNER, INTRUDER]);
    await setup();
    await repo.setDay(TODAY, 90);
    await repo.setPriority('python', 'off');
    for (const m of MODULES) {
      const t = { skill: m.skill, title: m.title };
      await repo.completeTask({ ...t, key: `learn:${m.slug}`, kind: 'learn', minutes: m.learn.minutes }, { minutes: 20 });
      await repo.saveTest({ kind: 'check', skill: m.skill, minutes: 3, answers: m.quiz.map((_, i) => ({ module: m.slug, right: i > 0 })) });
    }
    await repo.saveModule('sql-joins', { notes: 'Note', status: 'skipped' });
    await repo.deferTask({ key: 'practice:sql-joins', kind: 'practice', title: 'x', minutes: 40 });
    await repo.addTask('Read an article', 20, TODAY);
    await repo.saveProject('music-sql', { status: 'skipped' });
    const own = await repo.addProject({ title: 'Mine', description: null, skill_slugs: ['sql'], status: 'completed', steps: [], repo_url: 'https://example.com/a' });
    await repo.saveProject(own, { resume_line: 'Built it' });
    await repo.addCard('Q', 'A', null);
    const resume = await repo.addResume({ version_label: 'v1', target_role: 'Analyst', link: 'https://example.com/cv', notes: null });
    await repo.addResume({ version_label: 'v2', target_role: null, link: null, notes: null });
    await repo.saveCert(null, { name: 'SQL', provider: null, status: 'earned', target_on: null, earned_on: TODAY, expires_on: null, url: null });
    const a = await repo.saveApplication(null, { ...input, status: 'applied', resume_id: resume });
    await repo.addInterview({ application_id: a, scheduled_at: new Date().toISOString(), round_name: null, mode: null });
    await repo.saveAnswer({ slug: 'sql-joins', question: 'Q', topic: 'sql' }, { answer: 'A', confidence: 1 });

    expect(await upload(db)).toMatchObject({ failedPermanently: 0, deferred: 0, lastError: null });
    const tables = ['career_profiles', 'career_goals', 'skills', 'learning_modules', 'skill_assessments', 'study_tasks', 'study_days', 'study_sessions', 'revision_cards', 'projects', 'resumes', 'certifications', 'applications', 'interviews', 'interview_answers'];
    const { PULL_TABLES } = await import('@/stores/syncStore');
    for (const t of tables) {
      expect(PULL_TABLES).toContain(t);
      const rows = (await db.query<{ user_id: string }>(`select * from public.${t} where deleted_at is null`)).rows;
      expect(rows.length, t).toBe((await all(t)).length);
      expect(rows.length, t).toBeGreaterThan(0);
      for (const who of [['authenticated', INTRUDER], ['anon', null]] as const) {
        const seen = await asRole(db, who[0], who[1], () => db.query(`select * from public.${t}`)).then((r) => r.rows.length, () => 0);
        expect(seen, `${t} ${who[0]}`).toBe(0);
      }
    }
    // A second phone day: partial rows never reset saved values.
    await repo.setPriority('sql', 'later');
    await repo.saveSetup({ levels: { ...levels, sql: 3 } });
    expect(await upload(db)).toMatchObject({ failedPermanently: 0, lastError: null });
    expect((await db.query(`select priority, current_level from public.skills where slug in ('sql','python') order by slug desc`)).rows).toEqual([{ priority: 'later', current_level: 3 }, { priority: 'off', current_level: 0 }]);
  });
});

describe('setup answers', () => {
  const form = (over = {}) => ({ ...initialForm(null, [], []), internship: '1/6/2031', hours: ['0', '1.5', '', '', '', '', ''], ...over });
  it('reads dates, hours and a suggested start', () => {
    const r = readAll(form(), '2031-01-06');
    expect(r).toMatchObject({ step: null, values: { internship: '2031-06-01', job: null, minutes: [0, 90, 0, 0, 0, 0, 0], apply_from: '2031-03-23' } });
  });
  it.each([
    [{ internship: '' }, 'goals'], [{ internship: '31/2/2031' }, 'goals'], [{ internship: '1/1/2031' }, 'goals'], [{ job: '1/5/2031' }, 'goals'], [{ hours: ['', '', '', '', '', '', ''] }, 'time'], [{ hours: ['20', '', '', '', '', '', ''] }, 'time'], [{ applyFrom: '1/7/2031' }, 'applying'],
  ])('explains a wrong answer %#', (over, step) => expect(readAll(form(over), '2031-01-06')).toMatchObject({ step, problem: expect.stringMatching(/\w+\./) }));
});
