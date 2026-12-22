-- Adaptive training: health questions, starting check, equipment detail, effort and pain,
-- time breakdowns and calorie adjustments. Only adds columns and widens allowed values:
-- no existing row, workout, set or personal record is changed.

-- ================================================================ profile
alter table public.fitness_profiles
  drop constraint fitness_profiles_split_check,
  add constraint fitness_profiles_split_check check (split in ('auto','full_body','upper_lower','push_pull_legs','muscle_group')),
  -- null = not asked yet, '{}' = none of these apply
  add column health_flags text[] check (health_flags <@ array['condition','symptoms','advice','pregnant','kidney','diabetes_medicine','eating_disorder']),
  add column health_cleared_on date, -- you confirmed that a doctor cleared you to train
  add column ability jsonb not null default '{}' check (jsonb_typeof(ability) = 'object'),
  add column dumbbell_count int not null default 2 check (dumbbell_count in (1,2)), -- of each weight, or adjustable handles
  add column dumbbell_handle_kg numeric(5,2) check (dumbbell_handle_kg between 0 and 20),
  add column barbell_kg numeric(5,2) check (barbell_kg between 1 and 50),
  add column plates jsonb not null default '[]' check (jsonb_typeof(plates) = 'array'), -- [{"kg": 2.5, "count": 4}]
  -- How you log two dumbbells: the weight of each, or both together. null = not asked, read as each.
  add column dumbbell_basis text check (dumbbell_basis in ('each','total')),
  add column deficit_pace text not null default 'moderate' check (deficit_pace in ('gentle','moderate')),
  add column calorie_adjustment int not null default 0 check (calorie_adjustment between -300 and 300),
  add column calorie_reviewed_on date;

-- ================================================================ limitations
-- Cleared movements stay blocked unless you confirmed that a professional allowed them.
alter table public.physical_limitations
  add column cleared_tags text[] not null default '{}',
  add column cleared_on date,
  add constraint physical_limitations_cleared_check check (cleared_tags = '{}' or cleared_on is not null);

-- ================================================================ workouts
alter table public.workouts
  drop constraint workouts_focus_check,
  add constraint workouts_focus_check check (focus in ('full_a','full_b','full_c','upper','lower','push','pull','legs','chest','back','shoulders','recovery')),
  add column requested_minutes int check (requested_minutes between 5 and 240),
  add column plan_breakdown jsonb check (jsonb_typeof(plan_breakdown) = 'object'), -- seconds per part, before the personal correction
  add column readiness text check (readiness in ('good','tired'));

alter table public.workout_exercises
  add column reps_left int check (reps_left between 0 and 10), -- how many more you could have done
  add column feedback text[] not null default '{}' check (feedback <@ array['pain','fatigue','difficult']),
  add column pain_resolved_at timestamptz, -- until set, an exercise that hurt is not planned again
  add column progression text check (progression in ('reps','tempo','extra_set','trial')),
  add column pair int check (pair between 0 and 20); -- two exercises done alternately

alter table public.workout_sets
  add column weight_basis text check (weight_basis in ('each','total'));
