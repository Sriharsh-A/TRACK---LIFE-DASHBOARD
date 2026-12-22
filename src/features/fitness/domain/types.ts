/** Row shapes of the fitness tables, as stored locally and in Supabase. Always metric. */
export type UnitSystem = 'metric' | 'imperial';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Goal = 'lose_fat' | 'build_muscle' | 'get_stronger' | 'improve_endurance' | 'general_health';
export type TrainingMode = 'home' | 'gym' | 'dumbbell' | 'bodyweight';
export type SplitPref = 'auto' | 'full_body' | 'upper_lower' | 'push_pull_legs' | 'muscle_group';
export type Focus = 'full_a' | 'full_b' | 'full_c' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'chest' | 'back' | 'shoulders' | 'recovery';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type Space = 'compact' | 'standard' | 'large';
export type Equipment = 'dumbbells' | 'bench' | 'barbell' | 'rack' | 'kettlebell' | 'bands' | 'pullup_bar' | 'cable' | 'machines' | 'cardio_machine';
export type Severity = 'mild' | 'moderate' | 'severe';
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type HealthFlag = 'condition' | 'symptoms' | 'advice' | 'pregnant' | 'kidney' | 'diabetes_medicine' | 'eating_disorder';
/** How two dumbbells are logged. Plans and comparisons always use the weight of each. */
export type WeightBasis = 'each' | 'total';
export type Feedback = 'pain' | 'fatigue' | 'difficult';
export type Progression = 'reps' | 'tempo' | 'extra_set' | 'trial';
export interface Plate {
  kg: number;
  count: number; // how many you own in total
}
/** Your answers to the starting check. Missing = not answered. It picks a starting version; it is not medical clearance. */
export interface Ability {
  chair?: 'yes' | 'no';
  push_up?: 'floor' | 'counter' | 'wall' | 'none';
  step?: 'yes' | 'no';
  floor?: 'yes' | 'no';
  hinge?: 'yes' | 'no';
  walk?: 'yes' | 'no';
  last_trained?: 'now' | 'weeks' | 'months' | 'longer' | 'never';
}
/** 'label' = you copied it from the packet. Everything else is an estimate. */
export type ValueSource = 'estimate' | 'label';

export interface Profile {
  id: string;
  display_name: string | null;
  date_of_birth: string | null;
  country: string;
}

export interface FitnessProfile {
  id: string;
  height_cm: number | null;
  target_weight_kg: number | null;
  start_weight_kg: number | null;
  goals: Goal[];
  fitness_level: Level | null;
  workout_location: 'home' | 'gym' | 'both' | null;
  equipment: Equipment[];
  dumbbell_weights_kg: number[];
  workout_space: Space | null;
  preferred_minutes: number | null;
  workout_days: number[]; // 0 = Sunday
  training_mode: TrainingMode;
  split: SplitPref;
  diet_preferences: string[];
  daily_step_target: number;
  unit_system: UnitSystem;
  sex: 'male' | 'female' | null;
  activity_level: ActivityLevel;
  calorie_target: number | null; // null = use the estimate
  protein_target_g: number | null;
  setup_completed_at: string | null;
  // Added later: rows saved before that lack them, so every reader must allow undefined.
  health_flags?: HealthFlag[] | null; // null = not asked yet
  health_cleared_on?: string | null;
  ability?: Ability;
  dumbbell_count?: number;
  dumbbell_handle_kg?: number | null; // adjustable dumbbells: one empty handle with its collars
  barbell_kg?: number | null;
  plates?: Plate[];
  dumbbell_basis?: WeightBasis | null;
  deficit_pace?: 'gentle' | 'moderate';
  calorie_adjustment?: number;
  calorie_reviewed_on?: string | null;
}

export interface Limitation {
  id: string;
  body_area: string;
  description: string | null;
  severity: Severity;
  avoid_tags: string[];
  active: boolean;
  /** Movements you confirmed a professional allowed. Only valid together with the date. */
  cleared_tags?: string[];
  cleared_on?: string | null;
}

export interface Workout {
  id: string;
  title: string;
  focus: Focus | null;
  mode: TrainingMode | null;
  planned_for: string | null;
  status: 'planned' | 'in_progress' | 'completed' | 'skipped';
  started_at: string | null;
  completed_at: string | null;
  paused_at: string | null;
  paused_seconds: number;
  est_minutes: number | null;
  requested_minutes?: number | null;
  plan_breakdown?: Breakdown | null;
  readiness?: 'good' | 'tired' | null;
}

/** Seconds per part of a session. */
export interface Breakdown {
  warm: number;
  work: number;
  rest: number;
  setup: number;
  change: number;
  cardio: number;
  cool: number;
}

export interface WorkoutExercise {
  id: string;
  workout_id: string;
  exercise_id: string;
  order_index: number;
  target_sets: number | null;
  target_reps: string | null; // "8-12" or "20-45s"
  target_rest_seconds: number | null;
  target_weight_kg: number | null;
  note: string | null;
  status: 'pending' | 'done' | 'skipped' | 'replaced';
  replaced_by_exercise_id: string | null;
  reps_left?: number | null;
  feedback?: Feedback[];
  pain_resolved_at?: string | null;
  progression?: Progression | null;
  pair?: number | null;
}

export interface WorkoutSet {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  duration_seconds: number | null;
  weight_basis?: WeightBasis | null; // null = logged before this was asked
}

export interface BodyMetric {
  id: string;
  measured_on: string;
  weight_kg: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  hips_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
}

export interface DailyActivity {
  id: string;
  activity_date: string;
  steps: number;
  source: 'health_connect' | 'manual';
  synced_at: string;
}

export interface CustomFood {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein_g: number;
  value_source: ValueSource;
}

export interface FoodLog extends CustomFood {
  eaten_on: string;
  meal: Meal;
  quantity: number; // servings; kcal and protein_g are per serving
}
