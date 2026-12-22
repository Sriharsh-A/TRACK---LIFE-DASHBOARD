import type { Exercise } from './domain/exercises';
import { parseTarget } from './domain/session';
import type { ActivityLevel, Equipment, Goal, HealthFlag, Level, SplitPref, TrainingMode } from './domain/types';

export const GOALS: [Goal, string][] = [['lose_fat', 'Lose fat'], ['build_muscle', 'Build muscle'], ['get_stronger', 'Get stronger'], ['improve_endurance', 'Improve endurance'], ['general_health', 'General health']];
export const LEVELS: [Level, string][] = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
export const MODES: [TrainingMode, string][] = [['home', 'Home'], ['gym', 'Gym'], ['dumbbell', 'Dumbbells only'], ['bodyweight', 'Bodyweight']];
export const SPLITS: [SplitPref, string][] = [['auto', 'Choose for me'], ['full_body', 'Full body'], ['upper_lower', 'Upper / lower'], ['push_pull_legs', 'Push / pull / legs'], ['muscle_group', 'One muscle group a day']];
export const EQUIPMENT: [Equipment, string][] = [
  ['dumbbells', 'Dumbbells'], ['bench', 'Bench'], ['bands', 'Resistance bands'], ['pullup_bar', 'Pull-up bar'], ['kettlebell', 'Kettlebell'],
  ['barbell', 'Barbell'], ['rack', 'Rack with safety bars'], ['cable', 'Cable machine'], ['machines', 'Weight machines'], ['cardio_machine', 'Exercise bike'],
];
export const HEALTH: [HealthFlag, string][] = [
  ['condition', 'Heart, blood pressure, lung or metabolic disease'], ['symptoms', 'Chest pain, fainting, or unusual breathlessness'], ['advice', 'A doctor told me to limit exercise'],
  ['pregnant', 'Pregnant, breastfeeding or recently gave birth'], ['kidney', 'Kidney disease'], ['diabetes_medicine', 'Diabetes medicine or insulin'], ['eating_disorder', 'An eating disorder, now or before'],
];
export const EFFORT: [number, string][] = [[5, '5 or more'], [3, '3 or 4'], [1, '1 or 2'], [0, 'None']];
export const ACTIVITY: [ActivityLevel, string][] = [['sedentary', 'Mostly sitting'], ['light', 'Some walking'], ['moderate', 'On my feet a lot'], ['active', 'Physical work']];
export const DAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
export const DIETS: [string, string][] = [['vegetarian', 'Vegetarian'], ['eggetarian', 'Eggs, no meat'], ['vegan', 'Vegan'], ['non_vegetarian', 'I eat everything']];
export const SEVERITIES = [['mild', 'Mild'], ['moderate', 'Moderate'], ['severe', 'Severe']] as const;
export const FEELING = [['good', 'Good'], ['tired', 'Tired']] as const;
/** "3 × 8 to 12 reps each side", or "20 min" for cardio. */
export function targetText(e: Exercise, sets: number, reps: string | null): string {
  const t = parseTarget(reps);
  if (!t) return `${sets} sets`;
  if (e.pattern === 'cardio') return `${Math.round(t.high / 60)} min`;
  const amount = t.low === t.high ? `${t.low}` : `${t.low} to ${t.high}`;
  return `${sets} × ${amount} ${t.timed ? 'seconds' : 'reps'}${e.perSide ? ' each side' : ''}`;
}
export const STAGE = ['Settling in', 'Building up', 'Full amount'] as const;
export const labelOf = <T,>(options: readonly (readonly [T, string])[], value: T | null | undefined) => options.find(([v]) => v === value)?.[1] ?? 'Not set';
export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
