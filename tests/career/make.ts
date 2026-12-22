import type { Application, Assessment, CareerData, CareerProfile, StudySession, StudyTask } from '@/features/career/domain/types';

/** Invented data. The dates are only examples. */
export const TODAY = '2030-01-07'; // a Monday
export const week = (m: number) => Array<number>(7).fill(m);
let n = 0;
export const id = () => `id-${++n}`;

export function data(over: Partial<Omit<CareerData, 'profile'>> & { profile?: Partial<CareerProfile> } = {}): CareerData {
  const { profile, ...rest } = over;
  return {
    goals: [], skills: [], modules: [], assessments: [], tasks: [], days: [], sessions: [], cards: [], projects: [], resumes: [], certifications: [], applications: [], interviews: [], answers: [],
    ...rest,
    profile: { id: 'p', availability: [{ from: TODAY, minutes: week(120) }], apply_from: null, weekly_applications: 0, started_on: TODAY, setup_completed_at: TODAY, ...profile },
  };
}
export const goal = (goal_type: 'internship' | 'job', target_date: string) => ({ id: id(), title: goal_type, goal_type, target_date, status: 'active' as const });
export const done = (task_key: string, completed_on: string, planned_minutes = 30): StudyTask => ({ id: id(), task_key, kind: 'learn', title: task_key, planned_minutes, status: 'done', completed_on, deferred_until: null, scheduled_for: null, evidence: null });
export const session = (studied_on: string, minutes: number, task_key: string | null = null): StudySession => ({ id: id(), task_key, skill_id: null, title: null, studied_on, started_at: `${studied_on}T08:00:00Z`, ended_at: null, minutes, notes: null });
export const check = (module_slug: string, taken_on: string, score: number, kind: Assessment['kind'] = 'check'): Assessment => ({ id: id(), skill_id: 's', module_slug, kind, score, max_score: 4, taken_on, taken_at: `${taken_on}T09:00:00Z`, weak_areas: [] });
export const application = (over: Partial<Application> = {}): Application => ({
  id: id(), company: 'Example Ltd', role_title: 'Data analyst intern', application_type: 'internship', source: null, job_url: null, location: null, contact: null, applied_on: null, deadline_on: null,
  status: 'saved', history: [], next_step: null, next_step_on: null, resume_id: null, notes: null, ...over,
});
