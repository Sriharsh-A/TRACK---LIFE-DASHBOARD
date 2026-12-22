import { useMemo } from 'react';
import { useTable } from '@/data/queryClient';
import { estimateTargets, type Targets } from './domain/targets';
import { weightPoints } from './domain/body';
import { ageOn, dateKey } from './domain/dates';
import { trainingLog } from './domain/adapt';
import { performanceHistory } from './domain/session';
import type { BodyMetric, DailyActivity, FitnessProfile, FoodLog, Limitation, Profile, Workout, WorkoutExercise, WorkoutSet } from './domain/types';

/** Everything the fitness screens show, calculated from the rows on this phone. */
export function useFitness() {
  const profiles = useTable<Profile>('profiles');
  const fitnessRows = useTable<FitnessProfile>('fitness_profiles');
  const limitationRows = useTable<Limitation>('physical_limitations');
  const workoutRows = useTable<Workout>('workouts');
  const itemRows = useTable<WorkoutExercise>('workout_exercises');
  const setRows = useTable<WorkoutSet>('workout_sets');
  const bodyRows = useTable<BodyMetric>('body_metrics');
  const all = [profiles, fitnessRows, limitationRows, workoutRows, itemRows, setRows, bodyRows];

  const profile = profiles.data?.[0] ?? null;
  const fitness = fitnessRows.data?.[0] ?? null;
  const limitations = useMemo(() => (limitationRows.data ?? []).filter((l) => l.active), [limitationRows.data]);
  const workouts = useMemo(() => workoutRows.data ?? [], [workoutRows.data]);
  const items = useMemo(() => itemRows.data ?? [], [itemRows.data]);
  const sets = useMemo(() => setRows.data ?? [], [setRows.data]);
  const body = useMemo(() => bodyRows.data ?? [], [bodyRows.data]);
  const weights = useMemo(() => weightPoints(body), [body]);
  const history = useMemo(() => performanceHistory(workouts, items, sets, fitness?.dumbbell_basis), [workouts, items, sets, fitness?.dumbbell_basis]);
  const current = weights[weights.length - 1] ?? null;
  const today = dateKey();

  const training = useMemo(() => (fitness ? trainingLog(fitness, workouts, items, sets, today) : undefined), [fitness, workouts, items, sets, today]);

  const estimate = useMemo((): Targets | null => {
    if (!fitness?.height_cm || !profile?.date_of_birth || !current) return null;
    return estimateTargets({
      kg: current.kg, heightCm: fitness.height_cm, age: ageOn(profile.date_of_birth, today), sex: fitness.sex,
      activity: fitness.activity_level, goals: fitness.goals, targetKg: fitness.target_weight_kg,
      pace: fitness.deficit_pace, flags: fitness.health_flags ?? [], adjustment: fitness.calorie_adjustment,
    });
  }, [fitness, profile, current, today]);

  return {
    loading: all.some((q) => q.isPending),
    error: all.find((q) => q.error)?.error ?? null,
    today, profile, fitness, limitations, workouts, items, sets, body, weights, current, history, training, estimate,
    unit: fitness?.unit_system ?? ('metric' as const),
    running: workouts.find((w) => w.status === 'in_progress') ?? null,
    calories: fitness?.calorie_target ?? estimate?.calories ?? null,
    protein: fitness?.protein_target_g ?? estimate?.protein ?? null,
  };
}
export type FitnessData = ReturnType<typeof useFitness>;

export const useFoodLogs = () => useTable<FoodLog>('food_logs').data ?? [];
export const useStepRows = () => useTable<DailyActivity>('daily_activity').data ?? [];
