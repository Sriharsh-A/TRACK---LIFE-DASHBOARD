import type { SkillSlug } from './curriculum';
import type { InterviewTopic } from './interviewBank';

/** Rows as they are stored. Every date is a calendar day on your phone: 'YYYY-MM-DD'. */
export interface Availability {
  from: string;
  /** Minutes for Sunday (0) to Saturday (6). */
  minutes: number[];
}
export interface CareerProfile {
  id: string;
  /** Every change adds an entry, so past weeks keep the hours you had then. */
  availability: Availability[];
  apply_from: string | null;
  weekly_applications: number;
  started_on: string;
  setup_completed_at: string | null;
}
export type GoalType = 'internship' | 'job' | 'other';
export interface CareerGoal { id: string; title: string; goal_type: GoalType; target_date: string; status: 'active' | 'achieved' | 'missed' | 'paused' }
export type Priority = 'first' | 'normal' | 'later' | 'off';
export interface SkillRow { id: string; slug: SkillSlug | null; name: string; /** Your own rating, 0 to 4. */ current_level: number; priority: Priority; assessed_at: string | null }
export interface ModuleRow { id: string; slug: string | null; skill_id: string; title: string; status: 'available' | 'skipped' | string; known_source: 'self' | 'assessment' | null; notes: string | null }
export interface Assessment {
  id: string;
  skill_id: string;
  module_slug: string | null;
  kind: 'placement' | 'check' | 'review';
  score: number;
  max_score: number;
  taken_on: string;
  taken_at: string;
  weak_areas: string[];
}
export interface StudyTask {
  id: string;
  task_key: string;
  kind: string;
  title: string;
  planned_minutes: number;
  status: 'planned' | 'done' | 'skipped';
  completed_on: string | null;
  deferred_until: string | null;
  scheduled_for: string | null;
  evidence: string | null;
}
export interface StudyDay { id: string; study_date: string; minutes: number }
export interface StudySession { id: string; task_key: string | null; skill_id: string | null; title: string | null; studied_on: string; started_at: string; ended_at: string | null; minutes: number; notes: string | null }
export interface RevisionCard { id: string; skill_slug: SkillSlug | null; front: string; back: string; box: number; due_on: string; last_reviewed_on: string | null }
export interface ProjectMilestone { key: string; title: string; minutes: number; done: string; done_on: string | null }
export type ProjectStatus = 'idea' | 'in_progress' | 'completed' | 'published' | 'skipped';
export interface Project {
  id: string;
  template_slug: string | null;
  title: string;
  /** The business question. */
  description: string | null;
  skill_slugs: SkillSlug[];
  dataset: string | null;
  status: ProjectStatus;
  milestones: ProjectMilestone[];
  repo_url: string | null;
  dashboard_url: string | null;
  /** Findings, in your words. */
  writeup: string | null;
  resume_line: string | null;
  completed_on: string | null;
}
export interface Resume { id: string; version_label: string; target_role: string | null; link: string | null; checks: string[]; notes: string | null; is_current: boolean; created_at?: string }
export interface Certification { id: string; name: string; provider: string | null; status: 'planned' | 'in_progress' | 'earned'; target_on: string | null; earned_on: string | null; expires_on: string | null; url: string | null }
export type ApplicationStatus = 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn' | 'ghosted';
export interface Application {
  id: string;
  company: string;
  role_title: string;
  application_type: 'internship' | 'job';
  source: string | null;
  job_url: string | null;
  location: string | null;
  contact: string | null;
  applied_on: string | null;
  deadline_on: string | null;
  status: ApplicationStatus;
  /** Every status you gave it, in order. */
  history: { status: ApplicationStatus; on: string }[];
  next_step: string | null;
  next_step_on: string | null;
  resume_id: string | null;
  notes: string | null;
}
export interface Interview { id: string; application_id: string; scheduled_at: string; round_name: string | null; mode: string | null; outcome: 'pending' | 'passed' | 'failed' | 'cancelled'; notes: string | null }
export interface InterviewAnswer { id: string; question_slug: string | null; question: string; topic: InterviewTopic; answer: string | null; confidence: number | null; practised: number; last_practised_on: string | null }

/** Everything the planner looks at. */
export interface CareerData {
  profile: CareerProfile;
  goals: CareerGoal[];
  skills: SkillRow[];
  modules: ModuleRow[];
  assessments: Assessment[];
  tasks: StudyTask[];
  days: StudyDay[];
  sessions: StudySession[];
  cards: RevisionCard[];
  projects: Project[];
  resumes: Resume[];
  certifications: Certification[];
  applications: Application[];
  interviews: Interview[];
  answers: InterviewAnswer[];
}
