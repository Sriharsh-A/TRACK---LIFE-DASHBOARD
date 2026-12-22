import { addDays, daysBetween, weekStart } from './dates';
import type { BodyMetric } from './types';
import { round } from './units';

export interface WeightPoint {
  date: string;
  kg: number;
}

export function weightPoints(rows: BodyMetric[]): WeightPoint[] {
  return rows
    .filter((r) => r.weight_kg != null)
    .map((r) => ({ date: r.measured_on, kg: r.weight_kg! }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const bmi = (kg: number, heightCm: number) => kg / (heightCm / 100) ** 2;
export const HEALTHY_BMI_MIN = 18.5;
export const minHealthyWeight = (heightCm: number) => round(HEALTHY_BMI_MIN * (heightCm / 100) ** 2, 1);

export interface WeekAverage {
  week: string; // Monday
  kg: number;
  entries: number;
}

export function weeklyAverages(points: WeightPoint[]): WeekAverage[] {
  const weeks = new Map<string, number[]>();
  for (const p of points) {
    const w = weekStart(p.date);
    weeks.set(w, [...(weeks.get(w) ?? []), p.kg]);
  }
  return [...weeks].map(([week, v]) => ({ week, kg: round(v.reduce((a, b) => a + b, 0) / v.length, 2), entries: v.length }));
}

/** kg per week from a least-squares line over the last 28 days. Null until there is enough to mean something. */
export function weeklyTrend(points: WeightPoint[], today: string): number | null {
  const recent = points.filter((p) => p.date > addDays(today, -28) && p.date <= today);
  if (recent.length < 4 || daysBetween(recent[0]!.date, recent[recent.length - 1]!.date) < 10) return null;
  const xs = recent.map((p) => daysBetween(recent[0]!.date, p.date));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = recent.reduce((a, p) => a + p.kg, 0) / recent.length;
  const slope = recent.reduce((a, p, i) => a + (xs[i]! - mx) * (p.kg - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return round(slope * 7, 2);
}

/** 0..1 of the way from the starting weight to the target. Moving the wrong way is 0. */
export function targetProgress(start: number, current: number, target: number): number {
  if (start === target) return 1;
  return Math.min(1, Math.max(0, (start - current) / (start - target)));
}

/** Loss: 0.5% of body weight per week. Gain: 0.25%. */
export const safeWeeklyRate = (kg: number, direction: 'lose' | 'gain') => kg * (direction === 'lose' ? 0.005 : 0.0025);
/** Losing more than 1% per week, sustained, is flagged and never encouraged. */
export const tooFast = (trend: number | null, kg: number) => trend !== null && trend < -kg * 0.01;

export interface Milestone {
  kg: number;
  /** Earliest sensible date at the safe rate. */
  by: string;
  /** At half that rate. Weight loss slows down over time, so one exact date would be false precision. */
  latest: string;
  reached: boolean;
}

/** Up to five even steps to the target, dated at a safe pace from today's weight. */
export function milestones(start: number, current: number, target: number, today: string): Milestone[] {
  const total = target - start;
  if (Math.abs(total) < 0.5) return [];
  const steps = Math.min(5, Math.max(1, Math.round(Math.abs(total) / 2)));
  const direction = total < 0 ? 'lose' : 'gain';
  return Array.from({ length: steps }, (_, i) => {
    const kg = round(start + (total * (i + 1)) / steps, 1);
    const reached = direction === 'lose' ? current <= kg : current >= kg;
    const weeks = Math.abs(current - kg) / safeWeeklyRate(current, direction);
    return { kg, by: reached ? today : addDays(today, Math.ceil(weeks * 7)), latest: reached ? today : addDays(today, Math.ceil(weeks * 14)), reached };
  });
}
