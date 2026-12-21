-- Phase 2: Fitness. Adds planner preferences, nutrition targets, workout pause state,
-- per-exercise target weights, and food logging. Nothing existing is removed.

-- ================================================================ profile
alter table public.fitness_profiles
  alter column target_weight_kg type numeric(6,2), -- pounds convert to two decimals
  add column start_weight_kg numeric(6,2) check (start_weight_kg between 20 and 400),
  add column unit_system text not null default 'metric' check (unit_system in ('metric','imperial')),
  add column sex text check (sex in ('male','female')), -- optional; only sharpens the calorie estimate
  add column activity_level text not null default 'light' check (activity_level in ('sedentary','light','moderate','active')),
  add column training_mode text not null default 'home' check (training_mode in ('home','gym','dumbbell','bodyweight')),
  add column split text not null default 'auto' check (split in ('auto','full_body','upper_lower','push_pull_legs')),
  add column workout_days int[] not null default '{}' check (workout_days <@ array[0,1,2,3,4,5,6]), -- 0 = Sunday
  add column dumbbell_weights_kg numeric(6,2)[] not null default '{}',
  add column workout_space text check (workout_space in ('compact','standard','large')),
  add column calorie_target int check (calorie_target between 1000 and 8000), -- null = use the estimate
  add column protein_target_g int check (protein_target_g between 20 and 400),
  add column setup_completed_at timestamptz;

-- ================================================================ workouts
alter table public.workouts
  add column focus text check (focus in ('full_a','full_b','upper','lower','push','pull','legs','recovery')),
  add column mode text check (mode in ('home','gym','dumbbell','bodyweight')),
  add column paused_at timestamptz,
  add column paused_seconds int not null default 0 check (paused_seconds >= 0);

alter table public.workout_exercises
  add column target_weight_kg numeric(6,2) check (target_weight_kg between 0 and 1000),
  add column note text;

-- ================================================================ nutrition
create table public.custom_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  serving text not null default '1 serving' check (char_length(serving) <= 60),
  kcal numeric(6,1) not null check (kcal between 0 and 5000), -- per serving
  protein_g numeric(5,1) not null check (protein_g between 0 and 500),
  value_source text not null check (value_source in ('estimate','label')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- A log keeps its own copy of the values, so later edits to a food never rewrite history.
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  name text not null check (char_length(name) between 1 and 80),
  serving text not null default '1 serving' check (char_length(serving) <= 60),
  quantity numeric(5,2) not null default 1 check (quantity > 0 and quantity <= 50),
  kcal numeric(6,1) not null check (kcal between 0 and 5000), -- per serving
  protein_g numeric(5,1) not null check (protein_g between 0 and 500),
  value_source text not null check (value_source in ('estimate','label')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index food_logs_user_date_idx on public.food_logs (user_id, eaten_on desc);

-- ================================================================ security
do $$
begin
  perform private.apply_owner_policies('public.custom_foods'::regclass);
  perform private.apply_owner_policies('public.food_logs'::regclass);
end;
$$;
revoke all on public.custom_foods, public.food_logs from anon;

-- The phone downloads changes by updated_at, so that column must always be server time.
-- Until now an insert kept the phone's clock.
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','fitness_profiles','physical_limitations','workouts','workout_exercises','workout_sets',
    'daily_activity','body_metrics','custom_foods','food_logs'
  ] loop
    execute format('drop trigger set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before insert or update on public.%I
      for each row execute function private.set_updated_at()', t);
  end loop;
end;
$$;
