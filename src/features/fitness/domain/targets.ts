import { bmi, HEALTHY_BMI_MIN, weeklyTrend, type WeightPoint } from './body';
import { addDays, daysBetween, weekStart } from './dates';
import type { ActivityLevel, Goal, HealthFlag } from './types';

const ACTIVITY: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
/** Targets are never set below these, whatever the inputs say. */
export const calorieFloor = (sex: 'male' | 'female' | null) => (sex === 'male' ? 1500 : sex === 'female' ? 1200 : 1400);
/** Bigger deficits cost lean mass even with training (Murphy and Koehler 2022). */
export const MAX_DEFICIT = 500;
const GENTLE_DEFICIT = 250;
const KCAL_PER_KG = 7700;

export interface TargetInput {
  kg: number;
  heightCm: number;
  age: number;
  sex: 'male' | 'female' | null;
  activity: ActivityLevel;
  goals: Goal[];
  targetKg: number | null;
  pace?: 'gentle' | 'moderate';
  flags?: HealthFlag[];
  /** Accepted corrections from your own weight trend. */
  adjustment?: number;
}

export interface Targets {
  maintenance: number;
  calories: number;
  /** null: a doctor or dietitian should set it. */
  protein: number | null;
  goal: 'lose' | 'gain' | 'steady';
  /** kcal a day below maintenance. */
  deficit: number;
  /** Why the number is what it is, in plain words. */
  reason: string;
  /** Which body weight the protein is based on, and why. */
  proteinReason: string;
  cautions: string[];
}

/**
 * Mifflin-St Jeor resting estimate × activity. Deterministic, and only an estimate: real needs
 * differ between people by 10% or more.
 */
export function estimateTargets(i: TargetInput): Targets | null {
  if (i.age < 18) return null; // the formula is for adults
  const flags = i.flags ?? [];
  const sexTerm = i.sex === 'male' ? 5 : i.sex === 'female' ? -161 : -78; // unspecified: midpoint
  const maintenance = (10 * i.kg + 6.25 * i.heightCm - 5 * i.age + sexTerm) * ACTIVITY[i.activity];
  const wantsLoss = i.targetKg !== null ? i.targetKg < i.kg - 0.5 : i.goals.includes('lose_fat');
  const wantsGain = i.targetKg !== null ? i.targetKg > i.kg + 0.5 : i.goals.includes('build_muscle') && !i.goals.includes('lose_fat');
  const noDeficit = flags.includes('pregnant') || flags.includes('eating_disorder');

  let calories = maintenance;
  let goal: Targets['goal'] = 'steady';
  let reason = 'Estimated to keep your weight steady.';
  if (wantsLoss && noDeficit) {
    reason = 'TRACK does not suggest eating less here. Please plan this with a doctor or dietitian.';
  } else if (wantsLoss && bmi(i.kg, i.heightCm) <= HEALTHY_BMI_MIN) {
    reason = 'Your weight is at or below the healthy range, so no deficit is suggested.';
  } else if (wantsLoss) {
    goal = 'lose';
    const most = i.pace === 'gentle' ? GENTLE_DEFICIT : MAX_DEFICIT;
    calories = maintenance - Math.min((i.kg * 0.005 * KCAL_PER_KG) / 7, maintenance * 0.2, most);
    reason = `A ${i.pace === 'gentle' ? 'gentle' : 'moderate'} deficit of about ${round10(maintenance - calories)} kcal a day, for a slow loss that protects muscle.`;
  } else if (wantsGain) {
    goal = 'gain';
    calories = maintenance * 1.08;
    reason = 'Estimated for a slow gain that supports training.';
  }
  if (i.adjustment && !noDeficit) {
    calories += i.adjustment;
    reason += ` Includes ${i.adjustment > 0 ? '+' : ''}${i.adjustment} kcal from your own weight trend.`;
  }
  const floor = calorieFloor(i.sex);
  if (calories < floor) {
    calories = floor;
    reason = `Held at ${floor} kcal. TRACK does not suggest less than this.`;
  }

  const cautions: string[] = [];
  if (flags.includes('pregnant')) cautions.push('Pregnancy and breastfeeding change what you need. Use the numbers from your doctor, not this estimate.');
  if (flags.includes('eating_disorder')) cautions.push('Counting can do harm after an eating disorder. You can ignore these numbers, or plan with a professional.');
  if (flags.includes('kidney')) cautions.push('With kidney disease, protein should be set by your doctor or dietitian.');
  if (flags.includes('diabetes_medicine')) cautions.push('Eating less can cause low blood sugar with some diabetes medicines. Ask your doctor before you start.');
  const p = proteinFor(i);
  return {
    maintenance: round10(maintenance), calories: round10(calories), protein: flags.includes('kidney') ? null : p.grams, goal,
    deficit: Math.max(0, round10(maintenance) - round10(calories)), reason, proteinReason: flags.includes('kidney') ? 'Not calculated because of kidney disease.' : p.reason, cautions,
  };
}
const round10 = (n: number) => Math.round(n / 10) * 10;

/**
 * Fat tissue needs little protein, so above BMI 25 the target follows an adjusted weight: the weight
 * at BMI 25 plus a quarter of the rest (ESPEN: 1.0 to 1.5 g per kg of it). Never your target weight.
 */
function proteinFor(i: TargetInput): { grams: number; reason: string } {
  const active = i.goals.some((g) => g === 'build_muscle' || g === 'get_stronger' || g === 'lose_fat');
  const reference = 25 * (i.heightCm / 100) ** 2;
  const show = (n: number) => String(Math.round(n));
  const to5 = (n: number) => Math.round(n / 5) * 5;
  if (i.kg <= reference) {
    const per = active ? 1.6 : 1.2;
    return { grams: to5(i.kg * per), reason: `${per} g per kg of your actual weight, ${show(i.kg)} kg.` };
  }
  const adjusted = reference + 0.25 * (i.kg - reference);
  const byAdjusted = adjusted * (active ? 1.5 : 1.2);
  const byReference = reference * (active ? 1.6 : 1.2);
  // Keeps the target from dipping just above BMI 25.
  if (byReference > byAdjusted) return { grams: to5(byReference), reason: `${active ? 1.6 : 1.2} g per kg of a reference weight, ${show(reference)} kg: the weight at BMI 25 for your height.` };
  return { grams: to5(byAdjusted), reason: `${active ? 1.5 : 1.2} g per kg of an adjusted weight, ${show(adjusted)} kg. That is the weight at BMI 25 for your height (${show(reference)} kg) plus a quarter of the rest, because body fat needs little protein.` };
}

export type Suggestion = { delta: number; reason: string } | { delta: null; waiting: string } | null;
const REVIEW_DAYS = 21;
const MAX_ADJUSTMENT = 300;

/**
 * A small correction from your own data. Never from single weigh-ins: it needs three weeks, eight
 * entries spread over them, and food logged on most days. You accept or decline it.
 */
export function suggestCalories(i: { points: WeightPoint[]; foodDays: string[]; today: string; targets: Targets; kg: number; floor: number; adjustment: number; reviewedOn: string | null; gentle?: boolean }): Suggestion {
  const recent = i.points.filter((p) => p.date > addDays(i.today, -28) && p.date <= i.today);
  const weeks = new Set(recent.map((p) => weekStart(p.date))).size;
  const span = recent.length ? daysBetween(recent[0]!.date, recent[recent.length - 1]!.date) : 0;
  const logged = new Set(i.foodDays.filter((d) => d > addDays(i.today, -28) && d <= i.today)).size;
  if (i.reviewedOn && daysBetween(i.reviewedOn, i.today) < REVIEW_DAYS) return { delta: null, waiting: 'Your target changed recently. TRACK looks at it again after three weeks.' };
  const trend = weeklyTrend(i.points, i.today);
  if (recent.length < 8 || span < REVIEW_DAYS - 1 || weeks < 3 || trend === null) return { delta: null, waiting: `Needs weigh-ins over three weeks. So far ${recent.length} of 8 entries.` };
  if (logged < 14) return { delta: null, waiting: `Needs food logged on 14 of the last 28 days, to know what you really ate. So far ${logged}.` };
  const percent = (trend / i.kg) * 100;
  const text = `Your trend is ${trend > 0 ? '+' : ''}${trend} kg a week over four weeks.`;
  const change = (delta: number, why: string): Suggestion => {
    if (Math.abs(i.adjustment + delta) > MAX_ADJUSTMENT) return null;
    if (delta < 0 && i.targets.calories + delta < i.floor) return { delta: null, waiting: `${text} TRACK will not suggest less food than this. More walking, or checking portion sizes, helps more.` };
    return { delta, reason: `${text} ${why}` };
  };
  if (i.targets.goal === 'lose') {
    if (percent < -1) return change(150, 'That is faster than recommended and can cost muscle, so eat a little more.');
    const expected = (-i.targets.deficit * 7) / KCAL_PER_KG;
    // Slower than half the expected pace: the real deficit is then well under 500 kcal, even after this.
    if (trend > expected / 2) return change(-100, 'That is slower than expected, so a small change may help.');
    return null;
  }
  if (i.targets.goal === 'gain') {
    if (percent > 0.5) return change(-100, 'That is a fast gain, which adds more fat than muscle.');
    return percent < 0.05 ? change(100, 'You are hardly gaining, so eat a little more.') : null;
  }
  return percent > 0.25 ? change(-100, 'You wanted to stay steady.') : percent < -0.25 ? change(100, 'You wanted to stay steady.') : null;
}
