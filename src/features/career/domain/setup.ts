import { addDays, dateKey, fromKey } from '@/features/fitness/domain/dates';
import { SKILL_SLUGS, type SkillSlug } from './curriculum';
import { goalDate, suggestApplyFrom } from './planner';
import type { CareerGoal, CareerProfile, SkillRow } from './types';

/** Reads 5/3/2027, 05-03-2027 or 05.03.2027 as day, month, year. Null if it is no real date. */
export function readDay(text: string): string | null {
  const m = /^\s*(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})\s*$/.exec(text);
  if (!m) return null;
  const key = `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  return dateKey(fromKey(key)) === key ? key : null;
}
export const showDay = (key: string | null | undefined) => (key ? `${key.slice(8, 10)}/${key.slice(5, 7)}/${key.slice(0, 4)}` : '');
/** Puts the slashes in while you type digits. */
export function typeDay(next: string, before: string): string {
  if (next.length < before.length || !/^\d+$/.test(next.replace(/\//g, '')) || /\/\//.test(next)) return next;
  const d = next.replace(/\//g, '').slice(0, 8);
  // Someone who types 5/3/ sets the slashes alone.
  if (next.split('/').slice(0, -1).some((p, i) => i < 2 && p.length === 1)) return next;
  return d.length >= 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length >= 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** A day and a time as you typed them, as one moment. Null if it is not real. */
export function readMoment(day: string, time: string): string | null {
  const key = readDay(day);
  const m = /^\s*(\d{1,2})[:.](\d{2})\s*$/.exec(time);
  if (!key || !m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const d = fromKey(key);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.toISOString();
}

export const STEPS = ['goals', 'time', 'skills', 'applying'] as const;
export type SetupStep = (typeof STEPS)[number];
export interface SetupForm {
  internship: string;
  job: string;
  /** Hours as typed, Sunday to Saturday. */
  hours: string[];
  levels: Record<SkillSlug, number>;
  applyFrom: string;
  weekly: number;
}
export interface SetupValues {
  internship: string | null;
  job: string | null;
  minutes: number[];
  levels: Record<SkillSlug, number>;
  apply_from: string | null;
  weekly_applications: number;
}

const toHours = (m: number) => (m ? String(Math.round((m / 60) * 100) / 100) : '');
export function initialForm(profile: CareerProfile | null, goals: CareerGoal[], skills: SkillRow[]): SetupForm {
  const now = profile?.availability[profile.availability.length - 1]?.minutes;
  return {
    internship: showDay(goalDate({ goals }, 'internship')),
    job: showDay(goalDate({ goals }, 'job')),
    hours: now ? now.map(toHours) : ['', '', '', '', '', '', ''],
    levels: Object.fromEntries(SKILL_SLUGS.map((s) => [s, skills.find((x) => x.slug === s)?.current_level ?? 0])) as Record<SkillSlug, number>,
    applyFrom: showDay(profile?.apply_from),
    weekly: profile?.weekly_applications ?? 5,
  };
}

export type StepResult = { problem: string } | { problem: null; values: Partial<SetupValues> };
const bad = (problem: string): StepResult => ({ problem });

export function readStep(step: SetupStep, form: SetupForm, today: string): StepResult {
  if (step === 'goals') {
    const dates: (string | null)[] = [];
    for (const [text, name] of [[form.internship, 'internship'], [form.job, 'job']] as const) {
      const day = text.trim() ? readDay(text) : null;
      if (text.trim() && !day) return bad(`Write the ${name} date as day/month/year.`);
      if (day && day <= today) return bad(`The ${name} date must be in the future.`);
      if (day && day > addDays(today, 365 * 5)) return bad(`The ${name} date is more than five years away. Check the year.`);
      dates.push(day);
    }
    const [internship, job] = dates as [string | null, string | null];
    if (!internship && !job) return bad('Enter at least one target date. You can change it at any time.');
    if (internship && job && job < internship) return bad('The job date is before the internship date.');
    return { problem: null, values: { internship, job } };
  }
  if (step === 'time') {
    const minutes: number[] = [];
    for (const h of form.hours) {
      const n = h.trim() ? Number(h.trim().replace(',', '.')) : 0;
      if (!Number.isFinite(n) || n < 0 || n > 16) return bad('Enter hours between 0 and 16 for each day.');
      minutes.push(Math.round((n * 60) / 5) * 5);
    }
    if (!minutes.some(Boolean)) return bad('Enter the hours for at least one day.');
    return { problem: null, values: { minutes } };
  }
  if (step === 'skills') return { problem: null, values: { levels: form.levels } };
  const target = readDay(form.internship) ?? readDay(form.job);
  const typed = form.applyFrom.trim();
  const day = typed ? readDay(typed) : suggestApplyFrom(today, target);
  if (!day) return bad('Write the start date as day/month/year.');
  if (target && day > target) return bad('Start applying before your target date.');
  return { problem: null, values: { apply_from: day, weekly_applications: form.weekly } };
}

export function readAll(form: SetupForm, today: string): { step: SetupStep; problem: string } | { step: null; values: SetupValues } {
  let values: Partial<SetupValues> = {};
  for (const step of STEPS) {
    const r = readStep(step, form, today);
    if (r.problem !== null) return { step, problem: r.problem };
    values = { ...values, ...r.values };
  }
  return { step: null, values: values as SetupValues };
}
