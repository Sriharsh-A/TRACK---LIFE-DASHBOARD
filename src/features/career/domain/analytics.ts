import { addDays, weekStart } from '@/features/fitness/domain/dates';
import type { SkillSlug } from './curriculum';
import { availableOn, minutesOn } from './planner';
import type { CareerData } from './types';

export interface WeekStat { week: string; did: number; had: number }
/** Studied and available minutes for each week since you started, newest last. The current week counts up to today. */
export function weeks(data: CareerData, today: string, count = 8): WeekStat[] {
  const out: WeekStat[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const week = addDays(weekStart(today), -7 * i);
    if (addDays(week, 6) < data.profile.started_on) continue;
    const stat: WeekStat = { week, did: 0, had: 0 };
    for (let d = 0; d < 7; d++) {
      const date = addDays(week, d);
      if (date > today) break;
      stat.did += minutesOn(data, date);
      if (date >= data.profile.started_on) stat.had += availableOn(data, date);
    }
    out.push(stat);
  }
  return out;
}

/** Below this a day does not count as studied. */
export const STREAK_MINUTES = 10;
/** Study days in a row. Days you planned as free do not break it, and today only counts once you studied. */
export function streak(data: CareerData, today: string): number {
  let n = 0;
  for (let i = 0; i < 1000; i++) {
    const date = addDays(today, -i);
    const did = minutesOn(data, date) >= STREAK_MINUTES;
    if (did) n++;
    else if (i > 0 && (date < data.profile.started_on || availableOn(data, date) > 0)) break;
  }
  return n;
}

export function minutesBySkill(data: CareerData): { skill: SkillSlug; minutes: number }[] {
  const slug = new Map(data.skills.map((s) => [s.id, s.slug]));
  const sum = new Map<SkillSlug, number>();
  for (const s of data.sessions) {
    const k = s.skill_id ? slug.get(s.skill_id) : null;
    if (k) sum.set(k, (sum.get(k) ?? 0) + s.minutes);
  }
  return [...sum].map(([skill, minutes]) => ({ skill, minutes })).sort((a, b) => b.minutes - a.minutes);
}

/** Share of right answers in checks and reviews. null until there are three. */
export function accuracy(data: CareerData): { rate: number; tests: number } | null {
  const list = data.assessments.filter((a) => a.kind !== 'placement');
  if (list.length < 3) return null;
  return { rate: list.reduce((t, a) => t + a.score, 0) / list.reduce((t, a) => t + a.max_score, 0), tests: list.length };
}

export const hours = (minutes: number) => (minutes < 60 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(minutes % 60 && minutes < 600 ? 1 : 0)} h`);
