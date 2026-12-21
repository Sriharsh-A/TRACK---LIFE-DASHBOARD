import { bmi, HEALTHY_BMI_MIN } from './body';
import type { ActivityLevel, Goal } from './types';

const ACTIVITY: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
/** Targets are never set below these, whatever the inputs say. */
export const calorieFloor = (sex: 'male' | 'female' | null) => (sex === 'male' ? 1500 : sex === 'female' ? 1200 : 1400);

export interface TargetInput {
  kg: number;
  heightCm: number;
  age: number;
  sex: 'male' | 'female' | null;
  activity: ActivityLevel;
  goals: Goal[];
  targetKg: number | null;
}

export interface Targets {
  maintenance: number;
  calories: number;
  protein: number;
  /** Why the number is what it is, in plain words. */
  reason: string;
}

/**
 * Mifflin-St Jeor resting estimate × activity. Deterministic, and only an estimate: real needs
 * differ between people.
 */
export function estimateTargets(i: TargetInput): Targets | null {
  if (i.age < 18) return null; // the formula is for adults
  const sexTerm = i.sex === 'male' ? 5 : i.sex === 'female' ? -161 : -78; // unspecified: midpoint
  const maintenance = (10 * i.kg + 6.25 * i.heightCm - 5 * i.age + sexTerm) * ACTIVITY[i.activity];
  const wantsLoss = i.targetKg !== null ? i.targetKg < i.kg - 0.5 : i.goals.includes('lose_fat');
  const wantsGain = i.targetKg !== null ? i.targetKg > i.kg + 0.5 : i.goals.includes('build_muscle') && !i.goals.includes('lose_fat');

  let calories = maintenance;
  let reason = 'Estimated to keep your weight steady.';
  if (wantsLoss && bmi(i.kg, i.heightCm) <= HEALTHY_BMI_MIN) {
    reason = 'Your weight is at or below the healthy range, so no deficit is suggested.';
  } else if (wantsLoss) {
    // 0.5% of body weight a week, and never more than 20% below maintenance.
    calories = maintenance - Math.min((i.kg * 0.005 * 7700) / 7, maintenance * 0.2);
    reason = 'Estimated for a gradual loss of up to 0.5% of body weight a week.';
  } else if (wantsGain) {
    calories = maintenance * 1.08;
    reason = 'Estimated for a slow gain that supports training.';
  }
  const floor = calorieFloor(i.sex);
  if (calories < floor) {
    calories = floor;
    reason = `Held at ${floor} kcal. TRACK does not suggest less than this.`;
  }
  // Protein scales with a healthy-range weight, so it does not balloon at a high body weight.
  const refKg = Math.min(i.kg, 25 * (i.heightCm / 100) ** 2);
  const perKg = i.goals.some((g) => g === 'build_muscle' || g === 'get_stronger' || g === 'lose_fat') ? 1.6 : 1.2;
  return { maintenance: round10(maintenance), calories: round10(calories), protein: Math.round((refKg * perKg) / 5) * 5, reason };
}
const round10 = (n: number) => Math.round(n / 10) * 10;
