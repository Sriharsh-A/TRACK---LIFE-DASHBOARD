import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTable } from '@/data/queryClient';
import { dateKey } from '@/features/fitness/domain/dates';
import { asOfMorning, forecast, loadFor, simulate, todayPlan } from './domain/planner';
import { moduleStates, skillProgress } from './domain/progress';
import type { CareerData, CareerProfile } from './domain/types';

const TABLES = {
  goals: 'career_goals', skills: 'skills', modules: 'learning_modules', assessments: 'skill_assessments', tasks: 'study_tasks', days: 'study_days', sessions: 'study_sessions', cards: 'revision_cards',
  projects: 'projects', resumes: 'resumes', certifications: 'certifications', applications: 'applications', interviews: 'interviews', answers: 'interview_answers',
} as const satisfies Record<keyof Omit<CareerData, 'profile'>, string>;
const KEYS = Object.keys(TABLES) as (keyof typeof TABLES)[];

/** Everything calculated from the rows. */
function work(data: CareerData, today: string) {
  const states = moduleStates(data);
  const sim = simulate(data, today);
  return {
    data, today, states, sim,
    plan: todayPlan(data, today, sim.days[0]!),
    forecast: forecast(data, today, sim),
    load: loadFor(asOfMorning(data, today), today),
    skills: skillProgress(data, states),
  };
}
export type Career = ReturnType<typeof work>;

/** Several screens show the same rows at once, so the last result is shared. */
let last: { rows: readonly unknown[]; today: string; result: Career } | null = null;
function shared(profile: CareerProfile, lists: unknown[][], today: string): Career {
  const rows = [profile, ...lists];
  if (last && last.today === today && last.rows.every((r, i) => r === rows[i])) return last.result;
  const data = { profile, ...Object.fromEntries(KEYS.map((k, i) => [k, lists[i]])) } as unknown as CareerData;
  last = { rows, today, result: work(data, today) };
  return last.result;
}

/** The calendar day. Moves on when you come back to a screen after midnight. */
function useDay(): string {
  const [day, setDay] = useState(() => dateKey());
  useFocusEffect(useCallback(() => {
    const check = () => setDay(dateKey());
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, []));
  return day;
}

export function useCareer(): { loading: boolean; error: Error | null; career: Career | null; today: string } {
  const today = useDay();
  const profiles = useTable<CareerProfile>('career_profiles');
  // The order of TABLES never changes, so the hooks always run in the same order.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const lists = KEYS.map((k) => useTable<unknown>(TABLES[k]));
  const all = [profiles, ...lists];
  const loading = all.some((q) => q.isPending);
  const error = all.find((q) => q.error)?.error ?? null;
  const profile = profiles.data?.[0];
  const ready = !loading && !error && profile?.setup_completed_at;
  return { loading, error, today, career: ready ? shared(profile, lists.map((q) => q.data!), today) : null };
}
