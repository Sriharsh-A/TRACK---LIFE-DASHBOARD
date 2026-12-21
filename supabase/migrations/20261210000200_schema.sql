-- TRACK schema. Conventions:
--   id uuid PK (clients generate UUIDs so offline writes are idempotent)
--   user_id defaults to auth.uid(); created_at / updated_at / deleted_at (soft delete)
--   money is integer paise (bigint), never floating point
--   "enums" are text + CHECK so they can evolve without type migrations

-- ================================================================ profile
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  date_of_birth date check (date_of_birth > '1900-01-01'),
  country text not null default 'India',
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ================================================================ fitness
create table public.fitness_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  height_cm numeric(5,1) check (height_cm between 50 and 260),
  target_weight_kg numeric(5,1) check (target_weight_kg between 20 and 400),
  goals text[] not null default '{}',
  fitness_level text check (fitness_level in ('beginner','intermediate','advanced')),
  workout_location text check (workout_location in ('home','gym','both')),
  equipment text[] not null default '{}',
  space_notes text,
  preferred_minutes int check (preferred_minutes between 5 and 240),
  diet_preferences text[] not null default '{}',
  daily_step_target int not null default 8000 check (daily_step_target between 500 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.physical_limitations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body_area text not null,
  description text,
  severity text not null default 'moderate' check (severity in ('mild','moderate','severe')),
  avoid_tags text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete cascade, -- null = built-in
  slug text not null,
  name text not null,
  category text not null check (category in ('strength','cardio','mobility','stretching','plyometrics','core')),
  primary_muscles text[] not null default '{}',
  secondary_muscles text[] not null default '{}',
  equipment text[] not null default '{}',
  difficulty text not null default 'beginner' check (difficulty in ('beginner','intermediate','advanced')),
  instructions text[] not null default '{}',
  image_paths text[] not null default '{}',
  contraindication_tags text[] not null default '{}',
  source text not null default 'custom',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index exercise_library_slug_uq on public.exercise_library (coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  source text not null default 'generated' check (source in ('generated','custom')),
  planned_for date,
  status text not null default 'planned' check (status in ('planned','in_progress','completed','skipped')),
  started_at timestamptz,
  completed_at timestamptz,
  est_minutes int check (est_minutes between 1 and 600),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (completed_at is null or started_at is null or completed_at >= started_at)
);
create index workouts_user_planned_idx on public.workouts (user_id, planned_for desc);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercise_library (id) on delete restrict,
  order_index int not null check (order_index >= 0),
  target_sets int check (target_sets between 1 and 20),
  target_reps text, -- e.g. "8-12" or "30s"
  target_rest_seconds int check (target_rest_seconds between 0 and 900),
  status text not null default 'pending' check (status in ('pending','done','skipped','replaced')),
  replaced_by_exercise_id uuid references public.exercise_library (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index workout_exercises_workout_idx on public.workout_exercises (workout_id, order_index);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_exercise_id uuid not null references public.workout_exercises (id) on delete cascade,
  set_number int not null check (set_number between 1 and 50),
  reps int check (reps between 0 and 1000),
  weight_kg numeric(6,2) check (weight_kg between 0 and 1000),
  duration_seconds int check (duration_seconds between 0 and 36000),
  rpe numeric(3,1) check (rpe between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index workout_sets_exercise_idx on public.workout_sets (workout_exercise_id, set_number);

create table public.daily_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_date date not null,
  steps int not null check (steps between 0 and 200000),
  source text not null check (source in ('health_connect','manual')),
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, activity_date)
);

create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,2) check (weight_kg between 20 and 400),
  waist_cm numeric(5,1) check (waist_cm between 20 and 300),
  chest_cm numeric(5,1) check (chest_cm between 20 and 300),
  hips_cm numeric(5,1) check (hips_cm between 20 and 300),
  arm_cm numeric(5,1) check (arm_cm between 5 and 100),
  thigh_cm numeric(5,1) check (thigh_cm between 10 and 150),
  body_fat_pct numeric(4,1) check (body_fat_pct between 2 and 70),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index body_metrics_user_date_idx on public.body_metrics (user_id, measured_on desc);

-- ================================================================ finances
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('bank','credit_card','upi','cash','wallet','other')),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete cascade, -- null = built-in
  slug text not null,
  name text not null,
  kind text not null check (kind in ('income','expense')),
  is_essential boolean not null default false,
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index categories_slug_uq on public.categories (coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

create table public.recurring_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  amount_paise bigint not null check (amount_paise > 0),
  direction text not null default 'out' check (direction in ('in','out')),
  cadence text not null check (cadence in ('weekly','monthly','quarterly','yearly')),
  next_due_on date,
  category_id uuid references public.categories (id) on delete set null,
  account_id uuid references public.accounts (id) on delete set null,
  is_subscription boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.transaction_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_name text not null,
  storage_path text,
  bank_profile text,
  row_count int not null default 0 check (row_count >= 0),
  imported_count int not null default 0 check (imported_count >= 0),
  duplicate_count int not null default 0 check (duplicate_count >= 0),
  skipped_count int not null default 0 check (skipped_count >= 0),
  status text not null default 'previewed' check (status in ('previewed','imported','failed','reverted')),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_on date not null,
  occurred_at timestamptz,
  amount_paise bigint not null check (amount_paise > 0),
  direction text not null check (direction in ('in','out')),
  category_id uuid references public.categories (id) on delete set null,
  account_id uuid references public.accounts (id) on delete set null,
  merchant text,
  description text,
  note text,
  source text not null default 'manual' check (source in ('manual','import')),
  import_id uuid references public.transaction_imports (id) on delete set null,
  external_ref text,
  dedupe_hash text,
  recurring_item_id uuid references public.recurring_items (id) on delete set null,
  is_transfer boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index transactions_user_date_idx on public.transactions (user_id, occurred_on desc);
create index transactions_user_category_idx on public.transactions (user_id, category_id, occurred_on desc);
create unique index transactions_dedupe_uq on public.transactions (user_id, dedupe_hash)
  where dedupe_hash is not null and deleted_at is null;

create table public.categorization_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  match_field text not null default 'merchant' check (match_field in ('merchant','description')),
  match_type text not null default 'contains' check (match_type in ('contains','equals','regex')),
  pattern text not null check (char_length(pattern) between 1 and 200),
  category_id uuid not null references public.categories (id) on delete cascade,
  priority int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period text not null check (period in ('monthly','daily')),
  category_id uuid references public.categories (id) on delete cascade, -- null = overall
  limit_paise bigint not null check (limit_paise > 0),
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (effective_to is null or effective_to >= effective_from)
);

create table public.spending_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  rule_type text not null check (rule_type in ('consecutive_category','daily_limit','budget_threshold','repeat_merchant','spending_spike','subscription_charge')),
  params jsonb not null default '{}',
  enabled boolean not null default true,
  cooldown_hours int not null default 24 check (cooldown_hours between 0 and 720),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.spending_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rule_id uuid not null references public.spending_rules (id) on delete cascade,
  period_key text not null, -- e.g. "2026-12-10" so a rule fires once per period
  triggered_at timestamptz not null default now(),
  facts jsonb not null default '{}',
  message text not null,
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (rule_id, period_key)
);

-- ================================================================ career
create table public.career_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  goal_type text not null check (goal_type in ('internship','job','other')),
  target_date date not null,
  status text not null default 'active' check (status in ('active','achieved','missed','paused')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  track text not null default 'pre_internship' check (track in ('pre_internship','job','extended')),
  order_index int not null default 0,
  target_level int not null default 3 check (target_level between 1 and 5),
  current_level int not null default 0 check (current_level between 0 and 5),
  assessed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, name)
);

create table public.learning_modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  title text not null,
  objectives text[] not null default '{}',
  est_minutes int not null default 60 check (est_minutes between 5 and 600),
  exercise text,
  assignment text,
  resources jsonb not null default '[]',
  order_index int not null default 0,
  status text not null default 'available' check (status in ('locked','available','scheduled','in_progress','completed','skipped')),
  scheduled_for date,
  completed_at timestamptz,
  assignment_submission text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index learning_modules_schedule_idx on public.learning_modules (user_id, scheduled_for);
create index learning_modules_skill_idx on public.learning_modules (skill_id, order_index);

create table public.skill_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  score numeric(6,2) not null check (score >= 0),
  max_score numeric(6,2) not null check (max_score > 0),
  taken_at timestamptz not null default now(),
  weak_areas text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (score <= max_score)
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  module_id uuid references public.learning_modules (id) on delete set null,
  skill_id uuid references public.skills (id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz,
  minutes int not null check (minutes between 0 and 1440),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
create index study_sessions_user_started_idx on public.study_sessions (user_id, started_at desc);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  description text,
  skill_ids uuid[] not null default '{}',
  dataset text,
  status text not null default 'idea' check (status in ('idea','in_progress','completed','published')),
  repo_url text,
  dashboard_url text,
  writeup text,
  started_on date,
  completed_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version_label text not null,
  storage_path text,
  notes text,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index resumes_one_current_uq on public.resumes (user_id) where is_current and deleted_at is null;

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company text not null,
  role_title text not null,
  application_type text not null check (application_type in ('internship','job')),
  source text,
  job_url text,
  location text,
  applied_on date,
  deadline_on date,
  status text not null default 'saved' check (status in ('saved','applied','assessment','interview','offer','rejected','withdrawn','ghosted')),
  next_step text,
  next_step_at timestamptz,
  resume_id uuid references public.resumes (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index applications_user_status_idx on public.applications (user_id, status);
create index applications_user_deadline_idx on public.applications (user_id, deadline_on);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  scheduled_at timestamptz not null,
  round_name text,
  mode text,
  outcome text not null default 'pending' check (outcome in ('pending','passed','failed','cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index interviews_user_scheduled_idx on public.interviews (user_id, scheduled_at);

-- ================================================================ coach & daily
create table public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  checkin_date date not null,
  mood int check (mood between 1 and 5),
  energy int check (energy between 1 and 5),
  reflection text check (char_length(reflection) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, checkin_date)
);

create table public.coach_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('daily_briefing','weekly_review','alert','recovery_plan')),
  for_date date not null,
  facts jsonb not null,          -- exactly what the model was shown
  content jsonb not null,        -- structured model output
  model text not null,           -- which Claude model produced it
  prompt_version text not null,
  status text not null default 'active' check (status in ('active','dismissed','adjusted')),
  user_feedback text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index coach_insights_user_date_idx on public.coach_insights (user_id, for_date desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (category in ('workout','steps','learning','spending','deadline','checkin','weekly_review','coach')),
  title text not null,
  body text not null,
  scheduled_for timestamptz,
  delivered_at timestamptz,
  related_table text,
  related_id uuid,
  dedupe_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index notifications_dedupe_uq on public.notifications (user_id, dedupe_key) where dedupe_key is not null;

create table public.notification_prefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (category in ('workout','steps','learning','spending','deadline','checkin','weekly_review','coach')),
  enabled boolean not null default true,
  time_of_day time,
  quiet_start time,
  quiet_end time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, category)
);

-- ================================================================ security
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','fitness_profiles','physical_limitations','workouts','workout_exercises','workout_sets',
    'daily_activity','body_metrics','accounts','recurring_items','transaction_imports','transactions',
    'categorization_rules','budgets','spending_rules','spending_alerts','career_goals','skills',
    'learning_modules','skill_assessments','study_sessions','projects','resumes','applications',
    'interviews','daily_checkins','coach_insights','notifications','notification_prefs'
  ] loop
    perform private.apply_owner_policies(format('public.%I', t)::regclass);
  end loop;

  perform private.apply_reference_policies('public.exercise_library'::regclass);
  perform private.apply_reference_policies('public.categories'::regclass);
end;
$$;

-- The anonymous role gets nothing. Signed-in access goes through RLS above.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;
