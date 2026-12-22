import { addDays, daysBetween, weekday, weekStart } from '@/features/fitness/domain/dates';
import { CHECK_MINUTES, moduleBySlug, modulesOf, SKILL_NAME, type SkillSlug, type Tier } from './curriculum';
import { moduleStates, REVIEW_AFTER, type ModuleState } from './progress';
import { TEMPLATES } from './projects';
import type { CareerData, CareerProfile, Priority, Project, ProjectMilestone } from './types';

/**
 * Turns your hours, goals and results into a plan. No AI: the same rows always give the same plan.
 * Today is planned from what was true this morning, so the list does not jump around while you work.
 * Numbers without a source are engineering choices; docs/CAREER.md lists them.
 */
export type TaskKind = 'learn' | 'practice' | 'again' | 'check' | 'milestone' | 'review' | 'apply' | 'ready' | 'mock' | 'prep' | 'custom';
export interface PlanTask {
  key: string;
  kind: TaskKind;
  title: string;
  detail: string;
  minutes: number;
  /** Set when the task is longer than the time left that day. */
  left?: number;
  module?: string;
  projectKey?: string;
  skill?: SkillSlug;
  /** How many applications, or which modules to review. */
  count?: number;
  slugs?: string[];
  done: boolean;
}
export interface DayPlan {
  date: string;
  /** What you said you have. */
  available: number;
  /** What TRACK plans, after adapting to your last weeks. */
  budget: number;
  minutes: number;
  tasks: PlanTask[];
}

const APPLY_MINUTES = 25;
const REVIEW_MINUTES = 4;
/** So many topics fit in one sitting. */
export const REVIEW_TOPICS = 6;
/** Smallest useful piece of a longer task. */
const PIECE = 20;
const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// ------------------------------------------------------------------ time
/** Minutes you have on a day: your exception for that day, else the weekly hours valid then. */
export function availableOn(data: Pick<CareerData, 'profile' | 'days'>, date: string): number {
  const own = data.days.find((d) => d.study_date === date);
  if (own) return own.minutes;
  const list = [...data.profile.availability].sort((a, b) => a.from.localeCompare(b.from));
  const valid = list.filter((a) => a.from <= date).pop() ?? list[0];
  return valid?.minutes[weekday(date)] ?? 0;
}
export const minutesOn = (data: Pick<CareerData, 'sessions'>, date: string) => data.sessions.reduce((t, s) => t + (s.studied_on === date ? s.minutes : 0), 0);

export interface Load {
  /** Share of your time that TRACK fills. */
  factor: number;
  reason: string | null;
  restart: boolean;
}
/** Plan as much as you really do, plus a little. A plan you miss every day helps nobody. */
export function loadFor(data: CareerData, today: string): Load {
  const start = data.profile.started_on;
  const past: { date: string; have: number; did: number }[] = [];
  for (let i = 1; i <= 14; i++) {
    const date = addDays(today, -i);
    if (date < start) break;
    const have = availableOn(data, date);
    if (have) past.push({ date, have, did: minutesOn(data, date) });
  }
  if (past.length >= 3 && past.slice(0, 3).every((d) => !d.did)) return { factor: 0.5, restart: true, reason: 'You had a break, so today starts small. Nothing is lost: open work moved forward.' };
  if (past.length < 5) return { factor: 1, reason: null, restart: false };
  const ratio = past.reduce((t, d) => t + d.did, 0) / past.reduce((t, d) => t + d.have, 0);
  if (ratio >= 0.85) return { factor: 1, reason: null, restart: false };
  const factor = clamp(Math.round((ratio + 0.15) * 20) / 20, 0.5, 1);
  return { factor, restart: false, reason: factor < 1 ? `You used ${Math.round(ratio * 100)}% of your study time in the last two weeks, so days are planned lighter. Study more and they grow again.` : null };
}

/** How long tasks really take you, compared with the estimate. */
export function paceFor(data: CareerData): number {
  const spent = new Map<string, number>();
  for (const s of data.sessions) if (s.task_key) spent.set(s.task_key, (spent.get(s.task_key) ?? 0) + s.minutes);
  const ratios = data.tasks.filter((t) => t.status === 'done' && /^(learn|practice|project):/.test(t.task_key) && spent.get(t.task_key))
    .sort((a, b) => (b.completed_on ?? '').localeCompare(a.completed_on ?? '')).slice(0, 12)
    .map((t) => spent.get(t.task_key)! / t.planned_minutes).sort((a, b) => a - b);
  if (ratios.length < 4) return 1;
  const mid = ratios.length / 2;
  return clamp((ratios[Math.floor(mid)]! + ratios[Math.ceil(mid) - 1]!) / 2, 0.7, 1.6);
}

// ------------------------------------------------------------------ what is left, in order
interface Work { key: string; kind: TaskKind; title: string; detail: string; minutes: number; module?: string; projectKey?: string; skill: SkillSlug; whole?: boolean }
interface Lane { skill: SkillSlug; tier: Tier; rank: number; work: Work[]; next: number }

const ORDER: Record<Tier, readonly SkillSlug[]> = { core: ['excel', 'sql', 'business', 'viz', 'powerbi'], job: ['python', 'stats', 'pandas', 'cleaning', 'sql', 'business'] };
/** Pandas makes no sense without Python. */
const NEEDS: Partial<Record<SkillSlug, SkillSlug>> = { pandas: 'python', cleaning: 'pandas' };
const PRIORITY: Record<Priority, number> = { first: -2, normal: 0, later: 2, off: 99 };

export const projectKeyOf = (p: Pick<Project, 'id' | 'template_slug'>) => p.template_slug ?? p.id;
export const milestoneKey = (projectKey: string, key: string) => `project:${projectKey}:${key}`;

/** Milestones of a template, with what you already ticked off. */
export function milestonesOf(templateSlug: string, row: Project | undefined): ProjectMilestone[] {
  if (row?.milestones.length) return row.milestones;
  return (TEMPLATES.find((t) => t.slug === templateSlug)?.milestones ?? []).map((m) => ({ ...m, done_on: null }));
}

function lanes(data: CareerData, states: Map<string, ModuleState>): Lane[] {
  const pace = paceFor(data);
  const closed = new Set(data.tasks.filter((t) => t.status !== 'planned').map((t) => t.task_key));
  const spent = new Map<string, number>();
  for (const s of data.sessions) if (s.task_key) spent.set(s.task_key, (spent.get(s.task_key) ?? 0) + s.minutes);
  const left = (key: string, estimate: number) => round5(Math.max(10, estimate * pace - (spent.get(key) ?? 0)));
  const priority = new Map(data.skills.map((s) => [s.slug, s.priority]));

  const project = (key: string, title: string, skill: SkillSlug, steps: ProjectMilestone[]): Work[] =>
    steps.filter((m) => !m.done_on && !closed.has(milestoneKey(key, m.key))).map((m) => ({
      key: milestoneKey(key, m.key), kind: 'milestone', title: m.title, detail: title, minutes: left(milestoneKey(key, m.key), m.minutes), projectKey: key, skill,
    }));

  const moduleWork = ({ module: m, claimed, learned, practised, complete, failed }: ModuleState): Work[] => {
    if (complete) return [];
    const base = { module: m.slug, skill: m.skill, detail: SKILL_NAME[m.skill] };
    const out: Work[] = [];
    const add = (kind: TaskKind, title: string, estimate: number, key = `${kind}:${m.slug}`) => {
      if (!closed.has(key)) out.push({ ...base, key, kind, title, minutes: kind === 'check' ? CHECK_MINUTES : left(key, estimate), whole: kind === 'check' });
    };
    if (!claimed || failed) {
      if (!learned) add('learn', m.title, m.learn.minutes);
      else if (failed) add('again', `Weak points: ${m.title}`, 20, `again:${m.slug}:${failed}`);
      if (!practised) add('practice', `Exercise: ${m.title}`, m.practice.minutes);
    }
    out.push({ ...base, key: `check:${m.slug}`, kind: 'check', title: `Check: ${m.title}`, minutes: CHECK_MINUTES, whole: true });
    return out;
  };

  const out: Lane[] = [];
  for (const tier of ['core', 'job'] as const) {
    ORDER[tier].forEach((skill, i) => {
      const p = priority.get(skill) ?? 'normal';
      if (p === 'off') return;
      const work: Work[] = [];
      for (const row of data.projects) {
        // Your own running projects come first in their skill.
        if (!row.template_slug && row.status === 'in_progress' && (row.skill_slugs[0] ?? 'business') === skill && (tier === 'core' || !ORDER.core.includes(skill))) work.push(...project(row.id, row.title, skill, row.milestones));
      }
      for (const m of modulesOf(skill)) {
        if (m.tier === tier) work.push(...moduleWork(states.get(m.slug)!));
        for (const t of TEMPLATES.filter((x) => x.after === m.slug && x.tier === tier)) {
          const row = data.projects.find((x) => x.template_slug === t.slug);
          if (!row || row.status === 'idea' || row.status === 'in_progress') work.push(...project(t.slug, t.title, skill, milestonesOf(t.slug, row)));
        }
      }
      out.push({ skill, tier, rank: (tier === 'core' ? 0 : 1) + PRIORITY[p] + i / 100, work, next: 0 });
    });
  }
  return out.sort((a, b) => a.rank - b.rank);
}

// ------------------------------------------------------------------ before today
/** The rows as they were this morning. Manual changes (hours, priorities, "not today") count at once. */
export function asOfMorning(data: CareerData, today: string): CareerData {
  const early = <T,>(list: T[], day: (x: T) => string | null) => list.filter((x) => (day(x) ?? '') < today);
  return {
    ...data,
    tasks: data.tasks.map((t) => (t.status === 'done' && (t.completed_on ?? '') >= today ? { ...t, status: 'planned' as const } : t)),
    assessments: early(data.assessments, (a) => a.taken_on),
    sessions: early(data.sessions, (s) => s.studied_on),
    projects: data.projects.map((p) => ({ ...p, status: p.completed_on === today && p.milestones.some((m) => m.done_on && m.done_on >= today) ? 'in_progress' : p.status, milestones: p.milestones.map((m) => (m.done_on && m.done_on >= today ? { ...m, done_on: null } : m)) })),
    applications: data.applications.map((a) => (a.applied_on && a.applied_on >= today ? { ...a, applied_on: null } : a)),
    resumes: data.resumes.filter((r) => !r.created_at || localDay(r.created_at) < today),
    cards: data.cards.map((c) => (c.last_reviewed_on === today ? { ...c, due_on: today } : c)),
  };
}

// ------------------------------------------------------------------ simulation
/** Preparation for applying. Planned in the two weeks before you start, or at once when you already have. */
export const READY = [
  { key: 'ready:resume', title: 'Write your first resume version', detail: 'Use the checklist under Resume. It does not have to be perfect to start.', minutes: 75 },
  { key: 'ready:profile', title: 'Set up LinkedIn and your project page', detail: 'Headline, two sentences about you, links to your work.', minutes: 45 },
  { key: 'ready:intro', title: 'Prepare "Tell me about yourself"', detail: 'Write it under Interviews, then say it aloud three times.', minutes: 30 },
] as const;

export const coreDeadline = (data: Pick<CareerData, 'goals'>) => goalDate(data, 'internship') ?? goalDate(data, 'job');
export const goalDate = (data: Pick<CareerData, 'goals'>, type: 'internship' | 'job') =>
  data.goals.filter((g) => g.goal_type === type && g.status === 'active').map((g) => g.target_date).sort()[0] ?? null;

export interface Simulation {
  days: DayPlan[];
  /** Day on which the last core or job work is finished. null = not within the horizon. */
  coreDone: string | null;
  jobDone: string | null;
  /** Finishing day of every piece of work, by its key. */
  finish: Map<string, string>;
  coreMinutes: number;
  jobMinutes: number;
}

const HORIZON = 400;
export function simulate(input: CareerData, today: string, { days = HORIZON, scale = 1, factor }: { days?: number; scale?: number; factor?: number } = {}): Simulation {
  const data = asOfMorning(input, today);
  const states = moduleStates(data);
  const all = lanes(data, states);
  const load = factor ?? loadFor(data, today).factor;
  const minutes = (tier: Tier) => all.filter((l) => l.tier === tier).reduce((t, l) => t + l.work.reduce((s, w) => s + w.minutes, 0), 0);
  const result: Simulation = { days: [], coreDone: null, jobDone: null, finish: new Map(), coreMinutes: minutes('core'), jobMinutes: minutes('job') };
  const deferred = new Map(data.tasks.filter((t) => t.deferred_until).map((t) => [t.task_key, t.deferred_until!]));
  const reviews = new Map([...states].filter(([, s]) => s.reviewOn).map(([slug, s]) => [slug, { due: s.reviewOn!, passes: s.passes }]));
  let cardsDue = data.cards.filter((c) => c.due_on <= today).length;
  const custom = data.tasks.filter((t) => t.kind === 'custom' && t.status === 'planned').sort((a, b) => (a.scheduled_for ?? '').localeCompare(b.scheduled_for ?? ''));
  const customDone = new Set<string>();
  const closed = new Set(data.tasks.filter((t) => t.status !== 'planned').map((t) => t.task_key));
  const ready = READY.filter((r) => !closed.has(r.key) && !(r.key === 'ready:resume' && data.resumes.length));
  const readyLeft = ready.map((r) => ({ ...r, left: r.minutes as number }));
  const applied = new Map<string, number>();
  for (const a of data.applications) if (a.applied_on) applied.set(weekStart(a.applied_on), (applied.get(weekStart(a.applied_on)) ?? 0) + 1);
  const mocked = new Set([...closed].filter((k) => k.startsWith('mock:')));
  const applyFrom = data.profile.apply_from;
  const interviews = data.interviews.filter((i) => i.outcome === 'pending').map((i) => ({ ...i, day: localDay(i.scheduled_at) }));

  const open = (lane: Lane) => lane.next < lane.work.length;
  const finished = (tier: Tier) => !all.some((l) => l.tier === tier && open(l));
  if (finished('core')) result.coreDone = today;
  if (finished('job')) result.jobDone = today;

  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const available = availableOn(data, date);
    const budget = available ? round5(Math.min(16 * 60, available * scale) * load) : 0;
    const tasks: PlanTask[] = [];
    let rest = budget;
    const put = (t: Omit<PlanTask, 'done'>) => {
      tasks.push({ ...t, done: false });
      rest -= t.minutes;
    };

    // 1. An interview is close.
    for (const n of interviews.filter((x) => x.day >= date && daysBetween(date, x.day) <= 3)) {
      const key = `prep:${n.id}:${date}`;
      const app = data.applications.find((a) => a.id === n.application_id);
      const same = n.day === date;
      if (!closed.has(key) && (budget || same)) put({ key, kind: 'prep', title: same ? 'Read your interview notes' : 'Prepare your interview', detail: app ? `${app.company}, ${app.role_title}` : 'Interview', minutes: same ? 15 : Math.min(45, Math.max(20, round5(rest / 2))) });
    }
    if (budget) {
      // 2. Your own tasks. Unfinished ones stay until you finish or remove them.
      for (const t of custom) {
        if (customDone.has(t.id) || (t.scheduled_for ?? today) > date || (deferred.get(t.task_key) ?? '') > date) continue;
        put({ key: t.task_key, kind: 'custom', title: t.title, detail: 'Your own task', minutes: t.planned_minutes });
        customDone.add(t.id);
      }
      // 3. Reviews, before new material.
      const due = [...reviews].filter(([, r]) => r.due <= date).sort((a, b) => a[1].due.localeCompare(b[1].due));
      if ((due.length || cardsDue) && rest >= 5) {
        const limit = Math.max(10, budget * 0.25);
        const slugs = due.slice(0, Math.min(REVIEW_TOPICS, Math.max(1, Math.floor((limit - Math.min(cardsDue / 2, limit / 2)) / REVIEW_MINUTES)))).map(([s]) => s);
        const text = [slugs.length ? `${slugs.length} ${slugs.length === 1 ? 'topic' : 'topics'}` : '', cardsDue ? `${cardsDue} ${cardsDue === 1 ? 'card' : 'cards'}` : ''].filter(Boolean).join(' and ');
        put({ key: `review:${date}`, kind: 'review', title: 'Review', detail: text, minutes: round5(Math.min(limit, slugs.length * REVIEW_MINUTES + cardsDue / 2)), slugs, count: cardsDue });
        for (const s of slugs) {
          const r = reviews.get(s)!;
          const passes = r.passes + 1;
          reviews.set(s, { passes, due: addDays(date, REVIEW_AFTER[Math.min(passes, REVIEW_AFTER.length) - 1]!) });
        }
        cardsDue = 0;
      }
      // 4. Getting ready to apply, then applying. Both run beside learning, never instead of it.
      if (applyFrom && date >= addDays(applyFrom, -14)) {
        const r = readyLeft.find((x) => x.left > 0 && (deferred.get(x.key) ?? '') <= date);
        const share = Math.min(rest, Math.max(PIECE, budget * 0.5));
        if (r && share >= PIECE) {
          const m = Math.min(r.left, round5(share));
          put({ key: r.key, kind: 'ready', title: r.title, detail: r.detail, minutes: m, left: m < r.left ? r.left - m : undefined });
          r.left -= m;
        }
      }
      if (applyFrom && date >= applyFrom && data.profile.weekly_applications) {
        const week = weekStart(date);
        const open = data.profile.weekly_applications - (applied.get(week) ?? 0);
        let left = 0;
        for (let d = date; weekStart(d) === week; d = addDays(d, 1)) if (availableOn(data, d)) left++;
        const most = budget >= 45 || left === 1 ? Math.max(1, Math.floor((budget * 0.4) / APPLY_MINUTES)) : 0;
        const n = Math.min(Math.ceil(open / Math.max(1, left)), most);
        if (n > 0 && rest >= PIECE) {
          put({ key: `apply:${date}`, kind: 'apply', title: n === 1 ? 'Send 1 application' : `Send ${n} applications`, detail: 'Read the job text, match your resume, save it in TRACK', minutes: n * APPLY_MINUTES, count: n });
          applied.set(week, (applied.get(week) ?? 0) + n);
        }
        const mock = `mock:${week}`;
        if (!mocked.has(mock) && budget >= 60 && rest >= 50) {
          put({ key: mock, kind: 'mock', title: 'Practise 5 interview questions', detail: 'Answer aloud, then compare with the points', minutes: 30 });
          mocked.add(mock);
        }
      }
      // 5. Learning: at most two skills at a time.
      const free = (l: Lane) => open(l) && (deferred.get(l.work[l.next]!.key) ?? '') <= date
        && !all.some((n) => n.skill === NEEDS[l.skill] && n.tier === 'job' && open(n) && n !== l);
      const work = (lane: Lane, limit: number) => {
        let used = 0;
        while (free(lane) && limit - used >= 10) {
          const w = lane.work[lane.next]!;
          const room = limit - used;
          const fits = w.minutes <= room + 5;
          if (!fits && (w.whole || room < PIECE)) break;
          const m = fits ? w.minutes : Math.floor(room / 5) * 5;
          const before = tasks.find((t) => t.key === w.key);
          const left = fits ? undefined : w.minutes - m;
          if (before) Object.assign(before, { minutes: before.minutes + m, left });
          else tasks.push({ key: w.key, kind: w.kind, title: w.title, detail: w.detail, minutes: m, left, module: w.module, projectKey: w.projectKey, skill: w.skill, done: false });
          used += m;
          rest -= m;
          if (fits) {
            lane.next++;
            result.finish.set(w.key, date);
            if (w.kind === 'check') {
              reviews.set(w.module!, { passes: 1, due: addDays(date, REVIEW_AFTER[0]) });
            }
          } else w.minutes -= m;
        }
      };
      const now = all.filter(free).slice(0, 2);
      const [a, b] = now;
      if (a && b) {
        if (rest >= 90) {
          work(a, Math.round(rest * 0.6));
          work(b, rest);
          work(a, rest);
        } else {
          // Short days stay with one skill. Every third day belongs to the second.
          const second = ((daysBetween('2020-01-06', date) % 3) + 3) % 3 === 2;
          work(second ? b : a, rest);
          work(second ? a : b, rest);
        }
      } else if (a) work(a, rest);
      for (const l of all.filter((x) => free(x) && !now.includes(x))) if (rest >= PIECE) work(l, rest);
    }
    result.days.push({ date, available, budget, tasks, minutes: tasks.reduce((t, x) => t + x.minutes, 0) });
    if (!result.coreDone && finished('core')) result.coreDone = date;
    if (!result.jobDone && finished('job')) result.jobDone = date;
    if (days === HORIZON && result.coreDone && result.jobDone && i >= 14) break;
  }
  return result;
}

const pad = (n: number) => String(n).padStart(2, '0');
export function localDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ------------------------------------------------------------------ today
/** This morning's list with today's results on it, then anything extra you did. */
export function todayPlan(data: CareerData, today: string, plan: DayPlan): DayPlan {
  const done = new Map(data.tasks.filter((t) => t.status === 'done' && t.completed_on === today).map((t) => [t.task_key, t]));
  const checked = new Set(data.assessments.filter((a) => a.taken_on === today && a.module_slug).map((a) => a.module_slug!));
  const spent = (key: string) => data.sessions.reduce((t, s) => t + (s.studied_on === today && s.task_key === key ? s.minutes : 0), 0);
  const sent = data.applications.filter((a) => a.applied_on === today).length;
  const cards = data.cards.filter((c) => c.due_on <= today).length;
  const ticked = new Set(data.projects.flatMap((p) => p.milestones.filter((m) => m.done_on === today).map((m) => milestoneKey(projectKeyOf(p), m.key))));
  const isDone = (t: PlanTask): boolean => {
    if (t.kind === 'check') return checked.has(t.module!);
    if (t.kind === 'review') return (t.slugs ?? []).every((s) => checked.has(s)) && cards === 0;
    if (t.kind === 'apply') return sent >= (t.count ?? 1);
    if (t.key === 'ready:resume' && data.resumes.length) return true;
    if (done.has(t.key) || ticked.has(t.key)) return true;
    return !!t.left && spent(t.key) >= t.minutes - 5;
  };
  const tasks = plan.tasks.map((t) => ({ ...t, done: isDone(t) }));
  const extra = [...done.values()].filter((t) => !tasks.some((x) => x.key === t.task_key))
    .map((t): PlanTask => ({ key: t.task_key, kind: 'custom', title: t.title, detail: 'Extra', minutes: t.planned_minutes, done: true }));
  return { ...plan, tasks: [...tasks, ...extra] };
}

// ------------------------------------------------------------------ is it realistic?
export type Verdict = 'done' | 'on_track' | 'tight' | 'late' | 'no_time' | 'no_date';
export interface Forecast {
  verdict: Verdict;
  target: string | null;
  finish: string | null;
  daysLeft: number | null;
  /** Hours of core work left, and hours you have until the target at your real pace. */
  needHours: number;
  haveHours: number;
  /** Only when late: minutes on an average study day that would make it. null = not realistic. */
  perDay: number | null;
  nowPerDay: number;
  /** Titles of the core modules and projects that end after the target. */
  after: string[];
}
/** More focused study than this every day is not a plan. */
const MOST_PER_DAY = 240;

export function forecast(data: CareerData, today: string, sim = simulate(data, today)): Forecast {
  const target = coreDeadline(data);
  const load = loadFor(asOfMorning(data, today), today).factor;
  const end = target && target > today ? target : today;
  let have = 0;
  let studyDays = 0;
  for (let d = today; d < end; d = addDays(d, 1)) {
    const m = availableOn(data, d);
    have += m * load;
    if (m) studyDays++;
  }
  const nowPerDay = studyDays ? Math.round(have / load / studyDays) : 0;
  const base = { target, finish: sim.coreDone, daysLeft: target ? daysBetween(today, target) : null, needHours: Math.round(sim.coreMinutes / 60), haveHours: Math.round(have / 60), perDay: null, nowPerDay, after: [] as string[] };
  if (!sim.coreMinutes) return { ...base, verdict: 'done' };
  if (!sim.coreDone && !sim.days.some((d) => d.budget)) return { ...base, verdict: 'no_time' };
  if (!target) return { ...base, verdict: 'no_date' };
  if (sim.coreDone && sim.coreDone <= addDays(target, -7)) return { ...base, verdict: 'on_track' };
  if (sim.coreDone && sim.coreDone <= target) return { ...base, verdict: 'tight' };
  let perDay: number | null = null;
  if (nowPerDay && studyDays) {
    // Try larger days until the work fits, up to what a person can keep up.
    const most = MOST_PER_DAY / nowPerDay;
    for (let scale = 1.1; scale <= most + 0.001; scale += 0.1) {
      const done = simulate(data, today, { scale, factor: load, days: Math.max(1, daysBetween(today, target) + 1) }).coreDone;
      if (done && done <= target) {
        perDay = Math.min(MOST_PER_DAY, Math.ceil((nowPerDay * scale) / 5) * 5);
        break;
      }
    }
  }
  const morning = asOfMorning(data, today);
  const late = lanes(morning, moduleStates(morning)).filter((l) => l.tier === 'core').flatMap((l) => l.work).filter((w) => (sim.finish.get(w.key) ?? '9999') > target);
  const after = [...new Set(late.map((w) => (w.projectKey ? w.detail : moduleBySlug.get(w.module!)!.title)))];
  return { ...base, verdict: 'late', perDay, after };
}

/** A start for applying: about ten weeks before the target, not before next week, and never too late to matter. */
export function suggestApplyFrom(today: string, target: string | null): string {
  if (!target) return addDays(today, 28);
  const soon = addDays(today, 7);
  const wish = addDays(target, -70);
  return wish > soon ? wish : soon < target ? soon : today;
}

/** Minutes for each weekday as one line of history. A second change on the same day replaces the first. */
export function withAvailability(profile: Pick<CareerProfile, 'availability'>, minutes: number[], today: string) {
  return [...profile.availability.filter((a) => a.from < today), { from: today, minutes }];
}
