import { newId, readCached, readMeta, writeChanges, writeMeta, type Change } from '@/data/local';
import { stableId } from '@/lib/stableId';
import { useAuth } from '@/stores/authStore';
import { addDays, dateKey } from '@/features/fitness/domain/dates';
import { moveTo } from './domain/applications';
import { moduleBySlug, SKILL_NAME, SKILL_SLUGS, type SkillSlug } from './domain/curriculum';
import type { InterviewTopic } from './domain/interviewBank';
import { milestonesOf, projectKeyOf, milestoneKey, withAvailability } from './domain/planner';
import { nextCard } from './domain/progress';
import { templateBySlug } from './domain/projects';
import type { SetupValues } from './domain/setup';
import type {
  Application, ApplicationStatus, Assessment, CareerGoal, CareerProfile, Certification, Interview, InterviewAnswer, ModuleRow, Priority, Project, Resume, RevisionCard, SkillRow, StudyDay, StudyTask,
} from './domain/types';

/** Every change to career data. Saved on the phone first, uploaded later. */

function userId(): string {
  const id = useAuth.getState().session?.user.id;
  if (!id) throw new Error('You are signed out. Sign in to save.');
  return id;
}

// One change at a time: a double tap must not count twice.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}
type Values = Record<string, unknown>;
interface Base { id: string }

/** Change a row, or create it with everything the database requires. Never sends a half-filled new row. */
async function put<T extends Base>(table: string, id: string, whole: Values, patch: Values): Promise<Change> {
  const exists = (await readCached<T>(table)).some((r) => r.id === id);
  return exists ? { table, id, op: 'update', values: patch } : { table, id, op: 'insert', values: { ...whole, ...patch, deleted_at: null } };
}
const remove = (table: string, id: string) => writeChanges([{ table, id, op: 'update', values: { deleted_at: new Date().toISOString() } }]);

const skillId = (slug: SkillSlug) => stableId(userId(), 'skill', slug);
const skillValues = (slug: SkillSlug): Values => ({ slug, name: SKILL_NAME[slug], order_index: SKILL_SLUGS.indexOf(slug), current_level: 0, priority: 'normal' });

// ------------------------------------------------------------------ setup
async function goalChange(type: 'internship' | 'job', date: string | null): Promise<Change | null> {
  const id = stableId(userId(), 'goal', type);
  const exists = (await readCached<CareerGoal>('career_goals')).some((g) => g.id === id);
  if (!date) return exists ? { table: 'career_goals', id, op: 'update', values: { deleted_at: new Date().toISOString() } } : null;
  return put<CareerGoal>('career_goals', id, { title: type === 'internship' ? 'Data Analyst internship' : 'Data Analyst job', goal_type: type }, { target_date: date, status: 'active' });
}

/** Saves the answers of the setup, all together. Works for the first time and for changes. */
export function saveSetup(v: Partial<SetupValues>): Promise<void> {
  return serial(async () => {
    const uid = userId();
    const today = dateKey();
    const old = (await readCached<CareerProfile>('career_profiles'))[0];
    const changes: (Change | null)[] = [];
    const levels = v.levels;
    if (levels) for (const s of SKILL_SLUGS) changes.push(await put<SkillRow>('skills', skillId(s), skillValues(s), { current_level: levels[s] }));
    if (v.internship !== undefined) changes.push(await goalChange('internship', v.internship));
    if (v.job !== undefined) changes.push(await goalChange('job', v.job));
    const patch: Values = {};
    if (v.minutes) patch.availability = withAvailability(old ?? { availability: [] }, v.minutes, today);
    if (v.apply_from !== undefined) patch.apply_from = v.apply_from;
    if (v.weekly_applications !== undefined) patch.weekly_applications = v.weekly_applications;
    if (!old) changes.push({ table: 'career_profiles', id: stableId(uid, 'career_profile'), op: 'insert', values: { started_on: today, setup_completed_at: new Date().toISOString(), ...patch, deleted_at: null } });
    else if (Object.keys(patch).length) changes.push({ table: 'career_profiles', id: old.id, op: 'update', values: patch });
    await writeChanges(changes.filter((c) => c !== null));
  });
}

export const setPriority = (slug: SkillSlug, priority: Priority) => serial(async () => writeChanges([await put<SkillRow>('skills', skillId(slug), skillValues(slug), { priority })]));

/** Other hours for one day. null = back to your normal week. */
export function setDay(date: string, minutes: number | null): Promise<void> {
  return serial(async () => {
    const id = stableId(userId(), 'study_day', date);
    if (minutes !== null) return writeChanges([await put<StudyDay>('study_days', id, { study_date: date }, { minutes })]);
    if ((await readCached<StudyDay>('study_days')).some((d) => d.id === id)) await remove('study_days', id);
  });
}

// ------------------------------------------------------------------ modules and tasks
async function skillChange(slug: SkillSlug): Promise<Change[]> {
  // The server needs the skill before anything that points to it.
  return (await readCached<SkillRow>('skills')).some((s) => s.id === skillId(slug)) ? [] : [{ table: 'skills', id: skillId(slug), op: 'insert', values: skillValues(slug) }];
}
async function moduleChange(slug: string, patch: Values): Promise<Change[]> {
  const m = moduleBySlug.get(slug);
  if (!m) throw new Error('This module does not exist.');
  const id = stableId(userId(), 'module', slug);
  return [...(await skillChange(m.skill)), await put<ModuleRow>('learning_modules', id, { slug, skill_id: skillId(m.skill), title: m.title, status: 'available' }, patch)];
}
export const saveModule = (slug: string, patch: Partial<Pick<ModuleRow, 'known_source' | 'status' | 'notes'>>) => serial(async () => writeChanges(await moduleChange(slug, patch)));

export interface TaskInput { key: string; kind: string; title: string; minutes: number; skill?: SkillSlug }
const taskId = (key: string) => stableId(userId(), 'study_task', key);
const taskValues = (t: TaskInput): Values => ({ task_key: t.key, kind: t.kind, title: t.title, planned_minutes: Math.min(600, Math.max(5, Math.round(t.minutes))), status: 'planned' });

export interface Spent { minutes: number; notes?: string | null; startedAt?: string }
async function sessionChanges(t: Pick<TaskInput, 'key' | 'title' | 'skill'>, spent: Spent, date = dateKey()): Promise<Change[]> {
  const minutes = Math.round(spent.minutes);
  if (minutes < 1) return [];
  if (minutes > 1440) throw new Error('A day has 24 hours.');
  const now = new Date();
  const started = spent.startedAt ? new Date(spent.startedAt) : new Date(now.getTime() - minutes * 60_000);
  return [
    ...(t.skill ? await skillChange(t.skill) : []),
    {
      table: 'study_sessions', id: newId(), op: 'insert',
      values: { task_key: t.key || null, title: t.title, skill_id: t.skill ? skillId(t.skill) : null, studied_on: date, started_at: started.toISOString(), ended_at: (started > now ? started : now).toISOString(), minutes, notes: spent.notes || null },
    },
  ];
}

/** Study time without finishing the task. */
export const logStudy = (t: Pick<TaskInput, 'key' | 'title' | 'skill'>, spent: Spent, date?: string) => serial(async () => writeChanges(await sessionChanges(t, spent, date)));
export const deleteSession = (id: string) => remove('study_sessions', id);

/** The task is finished: its criteria are met. Time and evidence are saved with it. */
export function completeTask(t: TaskInput, spent: Spent, evidence?: string | null): Promise<void> {
  return serial(async () => {
    const id = taskId(t.key);
    const row = (await readCached<StudyTask>('study_tasks')).find((r) => r.id === id);
    if (row?.status === 'done') return;
    const patch: Values = { status: 'done', completed_on: dateKey(), deferred_until: null };
    if (evidence !== undefined) patch.evidence = evidence || null;
    const project = t.key.startsWith('project:') ? await tick(t.key, true) : [];
    await writeChanges([...(await sessionChanges(t, spent)), await put<StudyTask>('study_tasks', id, taskValues(t), patch), ...project]);
  });
}

/** Opens a finished or skipped task again. The time you logged stays. */
export function reopenTask(key: string): Promise<void> {
  return serial(async () => {
    const project = key.startsWith('project:') ? await tick(key, false) : [];
    const exists = (await readCached<StudyTask>('study_tasks')).some((t) => t.id === taskId(key));
    await writeChanges([...(exists ? [{ table: 'study_tasks', id: taskId(key), op: 'update' as const, values: { status: 'planned', completed_on: null, deferred_until: null } }] : []), ...project]);
  });
}
const TASK_KINDS = ['learn', 'practice', 'again', 'milestone', 'ready', 'mock', 'prep', 'custom'];
const setTask = (t: TaskInput, patch: Values) => serial(async () => {
  if (!TASK_KINDS.includes(t.kind)) throw new Error('This task cannot be moved.');
  await writeChanges([await put<StudyTask>('study_tasks', taskId(t.key), taskValues(t), patch)]);
});
/** "Not today": planned again from tomorrow. */
export const deferTask = (t: TaskInput, until = addDays(dateKey(), 1)) => setTask(t, { deferred_until: until, status: 'planned' });
export const skipTask = (t: TaskInput) => setTask(t, { status: 'skipped' });
export function addTask(title: string, minutes: number, date: string): Promise<void> {
  const key = `custom:${newId()}`;
  return setTask({ key, kind: 'custom', title: title.trim(), minutes }, { scheduled_for: date });
}
export const deleteTask = (key: string) => remove('study_tasks', taskId(key));

// ------------------------------------------------------------------ checks and cards
export interface TestInput {
  kind: Assessment['kind'];
  skill: SkillSlug;
  /** Right or wrong for each question, with the module it belongs to. */
  answers: { module: string; right: boolean }[];
  minutes: number;
}
/** Saves a check, a review of several modules, or a placement for a whole skill. */
export function saveTest(t: TestInput): Promise<void> {
  return serial(async () => {
    const [today, at] = [dateKey(), new Date().toISOString()];
    const changes: Change[] = [...(await skillChange(t.skill))];
    const row = (skill: SkillSlug, slug: string | null, list: TestInput['answers'], weak: string[]): Change => ({
      table: 'skill_assessments', id: newId(), op: 'insert',
      values: { skill_id: skillId(skill), module_slug: slug, kind: t.kind, score: list.filter((a) => a.right).length, max_score: list.length, taken_on: today, taken_at: at, weak_areas: weak },
    });
    if (t.kind === 'placement') {
      changes.push(row(t.skill, null, t.answers, t.answers.filter((a) => !a.right).map((a) => a.module)));
      for (const a of t.answers) if (a.right) changes.push(...(await moduleChange(a.module, { known_source: 'assessment' })));
      changes.push({ table: 'skills', id: skillId(t.skill), op: 'update', values: { assessed_at: at } });
    } else {
      for (const slug of new Set(t.answers.map((a) => a.module))) {
        const skill = moduleBySlug.get(slug)!.skill;
        if (skill !== t.skill) changes.push(...(await skillChange(skill)));
        changes.push(row(skill, slug, t.answers.filter((a) => a.module === slug), []));
      }
    }
    const single = new Set(t.answers.map((a) => a.module)).size === 1 ? moduleBySlug.get(t.answers[0]!.module) : null;
    const title = t.kind === 'placement' ? `Skill test: ${SKILL_NAME[t.skill]}` : t.kind === 'review' ? 'Review' : `Check: ${single?.title ?? ''}`;
    changes.push(...(await sessionChanges({ key: single && t.kind === 'check' ? `check:${single.slug}` : '', title, skill: t.skill }, { minutes: Math.max(1, t.minutes), startedAt: new Date(Date.now() - t.minutes * 60_000).toISOString() })));
    await writeChanges(changes);
  });
}

export const addCard = (front: string, back: string, skill: SkillSlug | null) =>
  writeChanges([{ table: 'revision_cards', id: newId(), op: 'insert', values: { front: front.trim(), back: back.trim(), skill_slug: skill, box: 0, due_on: addDays(dateKey(), 1), last_reviewed_on: null } }]);
export function reviewCard(card: RevisionCard, knew: boolean): Promise<void> {
  return serial(async () => {
    const today = dateKey();
    const now = (await readCached<RevisionCard>('revision_cards')).find((c) => c.id === card.id);
    if (!now || now.due_on > today) return;
    await writeChanges([{ table: 'revision_cards', id: card.id, op: 'update', values: { ...nextCard(now.box, knew, today), last_reviewed_on: today } }]);
  });
}
export const deleteCard = (id: string) => remove('revision_cards', id);

// ------------------------------------------------------------------ projects
const templateId = (slug: string) => stableId(userId(), 'project', slug);
const templateValues = (slug: string): Values => {
  const t = templateBySlug.get(slug);
  if (!t) throw new Error('This project does not exist.');
  return { template_slug: slug, title: t.title, description: t.question, skill_slugs: [...t.skills], status: 'idea', milestones: milestonesOf(slug, undefined) };
};
/** Ticks or unticks a milestone, and starts or finishes its project with it. */
async function tick(key: string, done: boolean): Promise<Change[]> {
  const [, projectKey, step] = key.split(':') as [string, string, string];
  const rows = await readCached<Project>('projects');
  const row = rows.find((p) => projectKeyOf(p) === projectKey);
  if (!row && !templateBySlug.has(projectKey)) throw new Error('This project no longer exists.');
  const today = dateKey();
  const milestones = (row ? row.milestones : milestonesOf(projectKey, undefined)).map((m) => (m.key === step ? { ...m, done_on: done ? (m.done_on ?? today) : null } : m));
  const all = milestones.length > 0 && milestones.every((m) => m.done_on);
  const patch: Values = { milestones };
  if (all && row?.status !== 'published') Object.assign(patch, { status: 'completed', completed_on: today });
  if (!all) Object.assign(patch, { status: 'in_progress', completed_on: null });
  if (!row) return [{ table: 'projects', id: templateId(projectKey), op: 'insert', values: { ...templateValues(projectKey), ...patch, started_on: today, deleted_at: null } }];
  return [{ table: 'projects', id: row.id, op: 'update', values: patch }];
}

export type ProjectPatch = Partial<Omit<Project, 'id' | 'template_slug'>>;
/** Change a project. `key` is the template slug, or the id of your own project. */
export function saveProject(key: string, patch: ProjectPatch): Promise<void> {
  return serial(async () => {
    const row = (await readCached<Project>('projects')).find((p) => projectKeyOf(p) === key);
    const values: Values = { ...patch };
    if ((patch.status === 'completed' || patch.status === 'published') && !row?.completed_on) values.completed_on = patch.completed_on ?? dateKey();
    await writeChanges([row ? { table: 'projects', id: row.id, op: 'update', values } : { table: 'projects', id: templateId(key), op: 'insert', values: { ...templateValues(key), ...values, deleted_at: null } }]);
  });
}
export async function addProject(p: { title: string; description: string | null; skill_slugs: SkillSlug[]; status: 'in_progress' | 'completed'; steps: { title: string; minutes: number }[]; repo_url: string | null }): Promise<string> {
  const id = newId();
  const today = dateKey();
  await writeChanges([{
    table: 'projects', id, op: 'insert',
    values: {
      title: p.title.trim(), description: p.description, skill_slugs: p.skill_slugs, status: p.status, repo_url: p.repo_url, template_slug: null,
      milestones: p.steps.map((s, i) => ({ key: `s${i + 1}`, title: s.title, minutes: s.minutes, done: 'You are satisfied with the result', done_on: p.status === 'completed' ? today : null })),
      started_on: p.status === 'in_progress' ? today : null, completed_on: p.status === 'completed' ? today : null,
    },
  }]);
  return id;
}
export const deleteProject = (id: string) => remove('projects', id);
export { milestoneKey };

// ------------------------------------------------------------------ applying
export type ApplicationInput = Omit<Application, 'id' | 'history' | 'status' | 'applied_on'> & { status: ApplicationStatus; applied_on?: string | null };
export function saveApplication(id: string | null, input: ApplicationInput): Promise<string> {
  return serial(async () => {
    const today = dateKey();
    const row = id ? (await readCached<Application>('applications')).find((a) => a.id === id) : undefined;
    if (id && !row) throw new Error('This application no longer exists.');
    const { status, applied_on, ...rest } = input;
    // A new entry starts its history here; an existing one adds to it.
    const moved = moveTo(row ?? { status: 'saved', history: [{ status: 'saved', on: today }], applied_on: null }, status, today);
    const values = { ...rest, ...moved, ...(applied_on !== undefined && status !== 'saved' ? { applied_on: applied_on ?? moved.applied_on } : {}) };
    const target = row?.id ?? newId();
    await writeChanges([{ table: 'applications', id: target, op: row ? 'update' : 'insert', values }]);
    return target;
  });
}
export function moveApplication(id: string, status: ApplicationStatus): Promise<void> {
  return serial(async () => {
    const row = (await readCached<Application>('applications')).find((a) => a.id === id);
    if (!row) throw new Error('This application no longer exists.');
    await writeChanges([{ table: 'applications', id, op: 'update', values: { ...moveTo(row, status, dateKey()) } }]);
  });
}
/** The interviews of an application go with it. */
export function deleteApplication(id: string): Promise<void> {
  return serial(async () => {
    const deleted_at = new Date().toISOString();
    const linked = (await readCached<Interview>('interviews')).filter((i) => i.application_id === id);
    await writeChanges([...linked.map((i): Change => ({ table: 'interviews', id: i.id, op: 'update', values: { deleted_at } })), { table: 'applications', id, op: 'update', values: { deleted_at } }]);
  });
}
/** Adding an interview also moves the application to "Interview". */
export function addInterview(i: Pick<Interview, 'application_id' | 'scheduled_at' | 'round_name' | 'mode'>): Promise<void> {
  return serial(async () => {
    const app = (await readCached<Application>('applications')).find((a) => a.id === i.application_id);
    if (!app) throw new Error('This application no longer exists.');
    const changes: Change[] = [{ table: 'interviews', id: newId(), op: 'insert', values: { ...i, outcome: 'pending', notes: null } }];
    if (['saved', 'applied', 'assessment', 'ghosted'].includes(app.status)) changes.push({ table: 'applications', id: app.id, op: 'update', values: { ...moveTo(app, 'interview', dateKey()) } });
    await writeChanges(changes);
  });
}
export const saveInterview = (id: string, patch: Partial<Pick<Interview, 'outcome' | 'notes'>>) => writeChanges([{ table: 'interviews', id, op: 'update', values: patch }]);
export const deleteInterview = (id: string) => remove('interviews', id);

export interface AnswerInput { slug: string | null; id?: string; question: string; topic: InterviewTopic }
const answerId = (q: AnswerInput) => q.id ?? (q.slug ? stableId(userId(), 'answer', q.slug) : newId());
/** Your notes for a question, or one more practice with how it went (1 to 3). */
export function saveAnswer(q: AnswerInput, change: { answer?: string | null; confidence?: number }): Promise<void> {
  return serial(async () => {
    const id = answerId(q);
    const row = (await readCached<InterviewAnswer>('interview_answers')).find((a) => a.id === id);
    const patch: Values = {};
    if (change.answer !== undefined) patch.answer = change.answer || null;
    if (change.confidence) Object.assign(patch, { confidence: change.confidence, practised: (row?.practised ?? 0) + 1, last_practised_on: dateKey() });
    await writeChanges([await put<InterviewAnswer>('interview_answers', id, { question_slug: q.slug, question: q.question, topic: q.topic, practised: 0 }, patch)]);
  });
}
export const deleteAnswer = (id: string) => remove('interview_answers', id);

// ------------------------------------------------------------------ resume and certificates
export type ResumeInput = Pick<Resume, 'version_label' | 'target_role' | 'link' | 'notes'>;
const onlyCurrent = async (id: string): Promise<Change[]> =>
  (await readCached<Resume>('resumes')).filter((r) => r.is_current && r.id !== id).map((r) => ({ table: 'resumes', id: r.id, op: 'update', values: { is_current: false } }));
/** A new version starts with the ticks of the current one and becomes the current one. */
export function addResume(input: ResumeInput): Promise<string> {
  return serial(async () => {
    const id = newId();
    const current = (await readCached<Resume>('resumes')).find((r) => r.is_current);
    await writeChanges([...(await onlyCurrent(id)), { table: 'resumes', id, op: 'insert', values: { ...input, checks: current?.checks ?? [], is_current: true } }]);
    return id;
  });
}
export const saveResume = (id: string, patch: Partial<ResumeInput & Pick<Resume, 'checks'>>) => writeChanges([{ table: 'resumes', id, op: 'update', values: patch }]);
export const useResume = (id: string) => serial(async () => writeChanges([...(await onlyCurrent(id)), { table: 'resumes', id, op: 'update', values: { is_current: true } }]));
export const deleteResume = (id: string) => remove('resumes', id);

export type CertInput = Omit<Certification, 'id'>;
export const saveCert = (id: string | null, input: CertInput) => writeChanges([{ table: 'certifications', id: id ?? newId(), op: id ? 'update' : 'insert', values: { ...input } }]);
export const deleteCert = (id: string) => remove('certifications', id);

// ------------------------------------------------------------------ timer
const TIMER = 'study_timer';
/** The running study timer survives closing the app. It stays on this phone, in the encrypted database. */
export const readTimer = () => readMeta(TIMER);
export const writeTimer = (value: string) => writeMeta(TIMER, value);
