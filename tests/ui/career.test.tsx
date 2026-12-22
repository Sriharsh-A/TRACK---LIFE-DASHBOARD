// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as device from '../auth/device';
import { setOnline } from '../auth/device';
import { OWNER } from '../db/harness';
import { addDays, dateKey } from '@/features/fitness/domain/dates';
import { moduleBySlug, SKILL_SLUGS, type SkillSlug } from '@/features/career/domain/curriculum';
import { showDay } from '@/features/career/domain/setup';
import type { Application, Assessment, CareerProfile, InterviewAnswer, StudySession, StudyTask } from '@/features/career/domain/types';

/** Real screens, real planner and the real encrypted storage. Only the phone itself is simulated. */
const nav = vi.hoisted(() => ({ params: {} as Record<string, string>, push: vi.fn(), replace: vi.fn(), back: vi.fn(), sync: { hydrated: true, online: true, running: false, lastError: null, syncNow: () => undefined } as Record<string, unknown> }));
vi.mock('react-native', async () => ({ ...(await import('./native')).reactNative, AppState: { addEventListener: () => ({ remove: () => undefined }) }, Platform: { OS: 'android', select: (x: Record<string, unknown>) => x.android ?? x.default } }));
vi.mock('react-native-reanimated', async () => (await import('./native')).reanimated);
vi.mock('react-native-gesture-handler', async () => (await import('./native')).gestures);
vi.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
vi.mock('react-native-svg', async () => (await import('./native')).svg);
vi.mock('react-native-safe-area-context', async () => (await import('./native')).safeArea);
vi.mock('expo-haptics', async () => (await import('./native')).haptics);
vi.mock('expo-linear-gradient', async () => (await import('./native')).gradient);
vi.mock('expo-linking', () => ({ openURL: vi.fn(async () => true) }));
vi.mock('expo-router', async () => {
  const { useEffect } = await import('react');
  return { router: { push: nav.push, navigate: nav.push, replace: nav.replace, back: nav.back, canGoBack: () => true }, useLocalSearchParams: () => nav.params, useFocusEffect: (fn: () => void) => useEffect(fn, [fn]) };
});
vi.mock('@react-native-community/netinfo', () => ({ default: device.netInfo }));
vi.mock('expo-crypto', () => device.expoCrypto);
vi.mock('expo-secure-store', () => device.secureStore);
vi.mock('expo-sqlite/kv-store', () => ({ default: device.prefs }));
vi.mock('expo-sqlite', () => device.expoSqlite);
vi.mock('@/data/encryptedStorage', () => ({ encryptedStorage: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }));
vi.mock('@/stores/syncStore', () => ({ useSync: () => nav.sync, requestSync: () => undefined }));

const TODAY = dateKey();
const levels = Object.fromEntries(SKILL_SLUGS.map((s) => [s, 0])) as Record<SkillSlug, number>;
const { queryClient } = await import('@/data/queryClient');
const local = await import('@/data/local');
const repo = await import('@/features/career/repo');
const { useAuth } = await import('@/stores/authStore');
const screens = {
  home: (await import('@/app/(tabs)/career')).default, setup: (await import('@/app/work/setup')).default, roadmap: (await import('@/app/work/roadmap')).default, module: (await import('@/app/work/module')).default,
  quiz: (await import('@/app/work/quiz')).default, task: (await import('@/app/work/task')).default, plan: (await import('@/app/work/plan')).default, projects: (await import('@/app/work/projects')).default, project: (await import('@/app/work/project')).default,
  revision: (await import('@/app/work/revision')).default, applications: (await import('@/app/work/applications')).default, application: (await import('@/app/work/application')).default, interview: (await import('@/app/work/interview')).default,
  resume: (await import('@/app/work/resume')).default, progress: (await import('@/app/work/progress')).default,
};

let root: Root;
let host: HTMLElement;
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 2)); });
async function open(name: keyof typeof screens, params: Record<string, string> = {}) {
  nav.params = params;
  const Screen = screens[name] as () => ReactNode;
  act(() => root.render(<QueryClientProvider client={queryClient}><Screen key={`${name}${JSON.stringify(params)}`} /></QueryClientProvider>));
  await settle();
}
const text = () => host.textContent ?? '';
const find = (label: string) => {
  const all = [...host.querySelectorAll<HTMLElement>('button, [role="button"], [role="checkbox"], [role="radio"]')];
  const name = (e: HTMLElement) => e.getAttribute('aria-label') ?? e.textContent ?? '';
  const hit = all.find((e) => name(e) === label) ?? all.find((e) => name(e).startsWith(label));
  if (!hit) throw new Error(`No "${label}" in: ${all.map(name).join(' | ')}`);
  return hit;
};
const press = async (label: string) => { act(() => find(label).click()); await settle(); };
async function type(label: string, value: string) {
  const el = host.querySelector<HTMLInputElement>(`input[aria-label="${label}"], textarea[aria-label="${label}"]`);
  if (!el) throw new Error(`No field ${label}: ${[...host.querySelectorAll('input,textarea')].map((e) => e.getAttribute('aria-label')).join(' | ')}`);
  act(() => {
    Object.getOwnPropertyDescriptor(el.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
const rows = <T,>(t: string) => local.readCached<T>(t);
const ready = () => repo.saveSetup({ internship: addDays(TODAY, 150), job: addDays(TODAY, 330), minutes: [60, 60, 60, 60, 60, 60, 60], levels, apply_from: addDays(TODAY, 40), weekly_applications: 5 });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  setOnline(false);
  useAuth.setState({ status: 'signed-in', session: { user: { id: OWNER } } as never });
  nav.sync = { ...nav.sync, hydrated: true };
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
  const { getDb } = await import('@/data/sqlite/db');
  const db = await getDb();
  await db.runAsync('delete from outbox');
  await db.runAsync('delete from cache_rows');
  queryClient.clear();
});

it('does not start a new plan before it knows what is saved', async () => {
  nav.sync = { ...nav.sync, hydrated: false, online: false };
  await open('home');
  expect(text()).toContain('Connect to the internet once');
  expect(() => find('Set up career')).toThrow();
});

it('goes from setup to a first day with real tasks', async () => {
  await open('setup');
  await press('Next');
  expect(text()).toContain('Enter at least one target date');
  await type('Internship, latest start', showDay(addDays(TODAY, 150)));
  await press('Next');
  await type('Monday to Friday, each day', '1');
  expect(text()).toContain('5 hours a week');
  await press('Next');
  await press('Next');
  await press('Create my plan');
  expect((await rows<CareerProfile>('career_profiles'))[0]!.availability[0]!.minutes).toEqual([0, 60, 60, 60, 60, 60, 0]);
  expect(nav.back).toHaveBeenCalled();
  await open('home');
  expect(text()).toContain('150');
  expect(text()).toMatch(/Excel/);
  expect(text()).not.toMatch(/undefined|NaN|\[object/);
});

it('finishes a task only when it is done, with time and proof', async () => {
  await ready();
  await open('task', { key: 'practice:excel-tables' });
  await press('Finish');
  expect(text()).toContain('Tick every line first');
  for (const d of moduleBySlug.get('excel-tables')!.practice.done) await press(d);
  await press('Finish');
  expect(text()).toContain('Enter the minutes');
  await type('Minutes today', '35');
  await type('Link to your file, or what you found out', 'Cleaned 200 rows');
  await press('Finish');
  expect(await rows<StudyTask>('study_tasks')).toMatchObject([{ task_key: 'practice:excel-tables', status: 'done', evidence: 'Cleaned 200 rows', completed_on: TODAY }]);
  expect(await rows<StudySession>('study_sessions')).toMatchObject([{ minutes: 35, studied_on: TODAY }]);
  expect(nav.replace).toHaveBeenCalledWith({ pathname: '/work/quiz', params: { kind: 'check', module: 'excel-tables' } });
});

it('scores a check from the right answers, and saves it once', async () => {
  await ready();
  const quiz = moduleBySlug.get('excel-tables')!.quiz;
  await open('quiz', { kind: 'check', module: 'excel-tables' });
  for (let i = 0; i < quiz.length; i++) {
    const q = quiz.find((x) => text().includes(x.ask))!;
    await press(q.options[i === 0 ? 1 : 0]!); // one mistake
    expect(text()).toContain(q.why);
    await press(i === quiz.length - 1 ? 'See the result' : 'Next question');
  }
  expect(text()).toContain('Passed.');
  expect(await rows<Assessment>('skill_assessments')).toMatchObject([{ module_slug: 'excel-tables', kind: 'check', score: quiz.length - 1, max_score: quiz.length }]);
  await open('roadmap');
  expect(text()).toContain('1 of 8');
});

it('records an application, its status and an interview', async () => {
  await ready();
  await open('application');
  await press('Save');
  expect(text()).toContain('Enter the company and the role');
  await type('Company', 'Example Ltd');
  await type('Role', 'Data analyst intern');
  await type('Link', 'javascript:alert(1)');
  await press('Save');
  expect(text()).toContain('The link is not complete');
  await type('Link', 'example.com/job');
  await press('Save');
  const [a] = await rows<Application>('applications');
  expect(a).toMatchObject({ status: 'saved', applied_on: null, job_url: 'https://example.com/job' });
  await open('application', { id: a!.id });
  await press('Applied');
  await press('Add an interview');
  await type('Day', showDay(addDays(TODAY, 2)));
  await type('Time', '14:30');
  await press('Save');
  expect((await rows<Application>('applications'))[0]).toMatchObject({ status: 'interview', applied_on: TODAY, history: [{ status: 'saved' }, { status: 'applied' }, { status: 'interview' }] });
  expect(await rows('interviews')).toHaveLength(1);
  await open('home');
  expect(text()).toContain('Prepare your interview');
});

it('saves interview practice, a resume and a certificate', async () => {
  await ready();
  await open('interview');
  await press('Next question');
  await press('Show the points');
  await press('Almost');
  expect(await rows<InterviewAnswer>('interview_answers')).toMatchObject([{ confidence: 2, practised: 1 }]);
  await open('resume');
  await press('Add your resume');
  await type('Name of this version', 'v1');
  await press('Save');
  await press('One page, saved as PDF');
  expect(await rows('resumes')).toMatchObject([{ version_label: 'v1', is_current: true, checks: ['page'] }]);
  await press('Add a certificate');
  await type('Certificate', 'Example certificate');
  await press('Earned');
  await press('Save');
  expect(text()).toContain('Enter the day you earned it');
});

it('logs study time by hand, and shows every screen without broken text', async () => {
  await ready();
  await open('progress');
  await press('Add study time');
  await type('What did you study?', 'Pivot practice');
  await press('Yesterday');
  await press('Save');
  expect(await rows<StudySession>('study_sessions')).toMatchObject([{ title: 'Pivot practice', minutes: 30, studied_on: addDays(TODAY, -1) }]);
  expect(text()).toContain('Pivot practice');
  for (const name of ['home', 'roadmap', 'plan', 'projects', 'revision', 'applications', 'interview', 'resume', 'progress'] as const) {
    await open(name);
    expect(text().length, name).toBeGreaterThan(80);
    expect(text(), name).not.toMatch(/undefined|NaN|\[object|no longer exists/);
  }
  for (const [name, params] of [['module', { slug: 'sql-joins' }], ['project', { key: 'retail-excel' }], ['quiz', { kind: 'placement', skill: 'sql' }], ['task', { key: 'project:retail-excel:brief' }]] as const) {
    await open(name, params);
    expect(text(), name).not.toMatch(/undefined|NaN|\[object|no longer exists|nothing to check/);
  }
});
