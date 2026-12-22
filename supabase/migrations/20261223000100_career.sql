-- Phase 3: Career. Extends the career tables from the first schema and adds the missing ones.
-- Additive: no existing row, column or table is removed. Course content lives in the app;
-- these tables hold only what you did.

-- ================================================================ profile
create table public.career_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  availability jsonb not null default '[]' check (jsonb_typeof(availability) = 'array'), -- [{from, minutes[7]}], newest last
  apply_from date,
  weekly_applications int not null default 5 check (weekly_applications between 0 and 50),
  started_on date not null,
  setup_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ================================================================ skills and modules
alter table public.skills
  add column slug text check (slug ~ '^[a-z]{2,20}$'),
  add column priority text not null default 'normal' check (priority in ('first','normal','later','off'));

alter table public.learning_modules
  add column slug text check (slug ~ '^[a-z0-9-]{2,60}$'),
  add column known_source text check (known_source in ('self','assessment')),
  add column notes text check (char_length(notes) <= 8000);
create unique index learning_modules_slug_uq on public.learning_modules (user_id, slug) where slug is not null;

alter table public.skill_assessments
  add column module_slug text check (module_slug ~ '^[a-z0-9-]{2,60}$'),
  add column kind text not null default 'check' check (kind in ('placement','check','review')),
  add column taken_on date;
create index skill_assessments_module_idx on public.skill_assessments (user_id, module_slug, taken_on);

-- ================================================================ planning and studying
create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_key text not null check (char_length(task_key) between 3 and 160),
  kind text not null check (kind in ('learn','practice','again','milestone','ready','mock','prep','custom')),
  title text not null check (char_length(title) between 1 and 200),
  planned_minutes int not null check (planned_minutes between 5 and 600),
  status text not null default 'planned' check (status in ('planned','done','skipped')),
  completed_on date,
  scheduled_for date,
  deferred_until date,
  evidence text check (char_length(evidence) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, task_key),
  check (status <> 'done' or completed_on is not null)
);
create index study_tasks_done_idx on public.study_tasks (user_id, completed_on);

-- One day with other hours than usual.
create table public.study_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  study_date date not null,
  minutes int not null check (minutes between 0 and 960),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, study_date)
);

alter table public.study_sessions
  add column task_key text check (char_length(task_key) <= 160),
  add column title text check (char_length(title) <= 200),
  add column studied_on date;
create index study_sessions_day_idx on public.study_sessions (user_id, studied_on);

create table public.revision_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill_slug text check (skill_slug ~ '^[a-z]{2,20}$'),
  front text not null check (char_length(front) between 1 and 500),
  back text not null check (char_length(back) between 1 and 2000),
  box int not null default 0 check (box between 0 and 10),
  due_on date not null,
  last_reviewed_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index revision_cards_due_idx on public.revision_cards (user_id, due_on);

-- ================================================================ projects
alter table public.projects
  drop constraint projects_status_check,
  add constraint projects_status_check check (status in ('idea','in_progress','completed','published','skipped')),
  add column template_slug text check (template_slug ~ '^[a-z0-9-]{2,60}$'),
  add column skill_slugs text[] not null default '{}',
  add column milestones jsonb not null default '[]' check (jsonb_typeof(milestones) = 'array'),
  add column resume_line text check (char_length(resume_line) <= 600);
create unique index projects_template_uq on public.projects (user_id, template_slug) where template_slug is not null;

-- ================================================================ resume and certificates
alter table public.resumes
  add column target_role text check (char_length(target_role) <= 120),
  add column link text check (link ~* '^https?://' and char_length(link) <= 1000),
  add column checks text[] not null default '{}';
-- The phone may upload "new current resume" before "old one is no longer current". The app keeps one current.
drop index public.resumes_one_current_uq;

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  provider text check (char_length(provider) <= 120),
  status text not null default 'planned' check (status in ('planned','in_progress','earned')),
  target_on date,
  earned_on date,
  expires_on date,
  url text check (url ~* '^https?://' and char_length(url) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (status <> 'earned' or earned_on is not null),
  check (expires_on is null or earned_on is null or expires_on >= earned_on)
);

-- ================================================================ applications and interviews
alter table public.applications
  add column contact text check (char_length(contact) <= 200),
  add column next_step_on date,
  add column history jsonb not null default '[]' check (jsonb_typeof(history) = 'array');

create table public.interview_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_slug text check (question_slug ~ '^[a-z0-9-]{2,60}$'), -- null = your own question
  question text not null check (char_length(question) between 1 and 500),
  topic text not null check (topic in ('behaviour','sql','excel','powerbi','business','stats')),
  answer text check (char_length(answer) <= 8000),
  confidence int check (confidence between 1 and 3),
  practised int not null default 0 check (practised >= 0),
  last_practised_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ================================================================ security
do $$
declare
  t text;
begin
  foreach t in array array['career_profiles','study_tasks','study_days','revision_cards','certifications','interview_answers'] loop
    perform private.apply_owner_policies(format('public.%I', t)::regclass);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;
