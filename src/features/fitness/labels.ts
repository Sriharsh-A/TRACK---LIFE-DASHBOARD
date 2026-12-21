import type { ActivityLevel, Equipment, Goal, Level, SplitPref, TrainingMode } from './domain/types';

export const GOALS: [Goal, string][] = [['lose_fat', 'Lose fat'], ['build_muscle', 'Build muscle'], ['get_stronger', 'Get stronger'], ['improve_endurance', 'Improve endurance'], ['general_health', 'General health']];
export const LEVELS: [Level, string][] = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
export const MODES: [TrainingMode, string][] = [['home', 'Home'], ['gym', 'Gym'], ['dumbbell', 'Dumbbells only'], ['bodyweight', 'Bodyweight']];
export const SPLITS: [SplitPref, string][] = [['auto', 'Choose for me'], ['full_body', 'Full body'], ['upper_lower', 'Upper / lower'], ['push_pull_legs', 'Push / pull / legs']];
export const EQUIPMENT: [Equipment, string][] = [
  ['dumbbells', 'Dumbbells'], ['bench', 'Bench'], ['bands', 'Resistance bands'], ['pullup_bar', 'Pull-up bar'], ['kettlebell', 'Kettlebell'],
  ['barbell', 'Barbell and rack'], ['cable', 'Cable machine'], ['machines', 'Weight machines'], ['cardio_machine', 'Exercise bike'],
];
export const ACTIVITY: [ActivityLevel, string][] = [['sedentary', 'Mostly sitting'], ['light', 'Some walking'], ['moderate', 'On my feet a lot'], ['active', 'Physical work']];
export const DAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
export const DIETS: [string, string][] = [['vegetarian', 'Vegetarian'], ['eggetarian', 'Eggs, no meat'], ['vegan', 'Vegan'], ['non_vegetarian', 'I eat everything']];
export const SEVERITIES = [['mild', 'Mild'], ['moderate', 'Moderate'], ['severe', 'Severe']] as const;
export const labelOf = <T,>(options: readonly (readonly [T, string])[], value: T | null | undefined) => options.find(([v]) => v === value)?.[1] ?? 'Not set';
export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
