import { CHECK_MINUTES, moduleBySlug, modulesOf, SKILL_NAME, type SkillSlug } from './curriculum';
import { milestoneKey, milestonesOf, projectKeyOf, READY, type TaskKind } from './planner';
import { shuffled } from './progress';
import { templateBySlug } from './projects';
import type { ResourceKey } from './resources';
import type { CareerData } from './types';

/** Everything a task screen shows, worked out from the task's key. */
export interface TaskInfo {
  key: string;
  kind: TaskKind;
  title: string;
  /** Where it belongs, e.g. "Excel". */
  area: string;
  estimate: number;
  text: string;
  goals: readonly string[];
  /** Finished when all of these are true. */
  done: readonly string[];
  outcome: string | null;
  read: readonly ResourceKey[];
  skill?: SkillSlug;
  module?: string;
  projectKey?: string;
  /** What to write down as proof. null = nothing to show. */
  evidence: string | null;
}
type Info = Partial<TaskInfo> & Pick<TaskInfo, 'title' | 'area' | 'estimate' | 'text'>;

const READY_INFO: Record<string, Pick<TaskInfo, 'text' | 'done' | 'read'>> = {
  'ready:resume': { text: 'Write one page with your skills, projects and education. Read the guide first, then fill in your own content. Save it as a version under Resume.', done: ['It is one page', 'Every skill on it is one you can show', 'It is saved under Resume with a link'], read: ['resumeGuide'] },
  'ready:profile': { text: 'Write a headline that names the role you want, a short introduction and links to your projects. Check your page on a phone, logged out.', done: ['The headline names your target role', 'At least one project is linked', 'Your contact details work'], read: ['gitHello', 'readme'] },
  'ready:intro': { text: 'Write 90 seconds: where you are now, one project with a result, what you look for. Save it under Interviews, then say it aloud three times.', done: ['It takes less than 90 seconds', 'It contains one result with a number', 'You said it three times without reading'], read: ['star'] },
};

export function describeTask(key: string, data: CareerData): TaskInfo | null {
  const [kind, a, b] = key.split(':') as [string, string?, string?];
  const make = (k: TaskKind, info: Info): TaskInfo => ({ key, kind: k, goals: [], done: [], outcome: null, read: [], evidence: null, ...info });
  const m = a ? moduleBySlug.get(a) : undefined;
  if (kind === 'learn' && m) {
    return make('learn', { title: m.title, area: SKILL_NAME[m.skill], estimate: m.learn.minutes, text: m.learn.text, goals: m.goals, read: m.learn.read, skill: m.skill, module: m.slug, done: ['You worked through the material and tried the examples', 'You can explain the main idea without looking'] });
  }
  if (kind === 'practice' && m) {
    return make('practice', { title: m.title, area: SKILL_NAME[m.skill], estimate: m.practice.minutes, text: m.practice.text, read: m.practice.read, skill: m.skill, module: m.slug, done: m.practice.done, outcome: m.practice.outcome, evidence: 'Link to your file, or what you found out' });
  }
  if (kind === 'again' && m) {
    return make('again', { title: `Weak points: ${m.title}`, area: SKILL_NAME[m.skill], estimate: 20, text: 'Your last check showed gaps. Read the explanations of the questions you missed, go back to that part of the material, and repeat one step of the exercise from memory.', goals: m.goals, read: [...m.learn.read, ...m.practice.read].slice(0, 4), skill: m.skill, module: m.slug, done: ['You can explain each question you missed', 'You repeated one step without looking'] });
  }
  if (kind === 'check' && m) return make('check', { title: m.title, area: SKILL_NAME[m.skill], estimate: CHECK_MINUTES, text: '', skill: m.skill, module: m.slug });
  if (kind === 'project' && a && b) {
    const row = data.projects.find((p) => projectKeyOf(p) === a);
    const step = milestonesOf(a, row).find((x) => x.key === b);
    if (!step) return null;
    const title = row?.title ?? projectTitle(a, data);
    return make('milestone', { key: milestoneKey(a, b), title: step.title, area: title, estimate: step.minutes, text: row?.description ?? '', done: [step.done], projectKey: a, skill: row?.skill_slugs[0] ?? templateSkill(a), evidence: 'Link, or what you decided and why' });
  }
  const ready = READY.find((r) => r.key === key);
  if (ready) return make('ready', { title: ready.title, area: 'Getting ready to apply', estimate: ready.minutes, evidence: null, ...READY_INFO[key]! });
  if (kind === 'mock') return make('mock', { title: 'Practise 5 interview questions', area: 'Interviews', estimate: 30, text: 'Pick five questions from different topics. Answer each aloud in under two minutes, then compare with the points and mark how it went.', done: ['You answered five questions aloud', 'You marked each one'], read: ['star'] });
  if (kind === 'prep' && a) {
    const i = data.interviews.find((x) => x.id === a);
    const app = data.applications.find((x) => x.id === i?.application_id);
    if (!i || !app) return null;
    return make('prep', { title: `Interview at ${app.company}`, area: app.role_title, estimate: 45, text: 'Read the job text again and match each requirement with something you did. Look at the product and one recent news item. Practise your introduction and one project story aloud.', done: ['Each requirement has an example from you', 'You have two questions for them', 'You checked the time, the link or the address'], read: ['star'] });
  }
  if (kind === 'custom') {
    const t = data.tasks.find((x) => x.task_key === key);
    return t ? make('custom', { title: t.title, area: 'Your own task', estimate: t.planned_minutes, text: '', evidence: 'Notes' }) : null;
  }
  return null;
}

export const projectTitle = (key: string, data: Pick<CareerData, 'projects'>) => data.projects.find((p) => projectKeyOf(p) === key)?.title ?? templateBySlug.get(key)?.title ?? 'Project';
const templateSkill = (key: string) => templateBySlug.get(key)?.skill;

/** Questions for one check or review. The same day gives the same questions, another day others. */
export function reviewQuestions(slugs: readonly string[], seed: string, each: number) {
  return slugs.flatMap((slug) => {
    const m = moduleBySlug.get(slug);
    return m ? shuffled(m.quiz, `${seed}${slug}`).slice(0, each).map((question) => ({ module: slug, question })) : [];
  });
}
/** Two questions per module, for the modules an internship needs. You know a module when both are right. */
export const placementQuestions = (skill: SkillSlug, seed: string) => {
  const list = modulesOf(skill).filter((m) => m.tier === 'core');
  return (list.length ? list : modulesOf(skill)).flatMap((m) => reviewQuestions([m.slug], seed, 2));
};
