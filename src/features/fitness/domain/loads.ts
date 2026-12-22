import type { Exercise } from './exercises';
import type { FitnessProfile, Plate, TrainingMode, WeightBasis } from './types';
import { round } from './units';

/** Weights you can really make, lightest first. An empty list means unknown, or a full gym. */
export interface Loads {
  /** Each of two dumbbells used together. */
  pair: number[];
  /** One dumbbell on its own: all plates can go on it. */
  single: number[];
  /** Barbell including the bar. */
  bar: number[];
}
export const NO_LOADS: Loads = { pair: [], single: [], bar: [] };

/** Every sum one end can hold, with the plates that make it. Both ends always match, so nothing tips. */
function perEnd(plates: Plate[], ends: number): Map<number, number[]> {
  let sums = new Map<number, number[]>([[0, []]]);
  for (const { kg, count } of [...plates].sort((a, b) => b.kg - a.kg)) {
    const next = new Map(sums);
    for (const [sum, used] of sums) {
      for (let k = 1; k <= Math.min(8, Math.floor(count / ends)); k++) {
        const total = round(sum + k * kg, 2);
        const with_ = [...used, ...Array<number>(k).fill(kg)];
        if ((next.get(total)?.length ?? Infinity) > with_.length) next.set(total, with_);
      }
    }
    sums = next;
  }
  return sums;
}
const totals = (empty: number, plates: Plate[], ends: number) => [...perEnd(plates, ends).keys()].map((s) => round(empty + 2 * s, 2));
const sorted = (list: number[]) => [...new Set(list)].filter((n) => n > 0).sort((a, b) => a - b);

type Gear = Pick<FitnessProfile, 'dumbbell_weights_kg' | 'dumbbell_handle_kg' | 'barbell_kg' | 'plates'>;
export function loadsFor(p: Gear, mode: TrainingMode): Loads {
  if (mode === 'gym') return NO_LOADS;
  const plates = p.plates ?? [];
  const handle = p.dumbbell_handle_kg;
  const adjustable = (ends: number) => (handle == null ? [] : totals(handle, plates, ends));
  return {
    pair: sorted([...p.dumbbell_weights_kg, ...adjustable(4)]), // two dumbbells = four ends
    single: sorted([...p.dumbbell_weights_kg, ...adjustable(2)]),
    bar: p.barbell_kg == null ? [] : sorted(totals(p.barbell_kg, plates, 2)),
  };
}

const optionsFor = (e: Exercise, l: Loads) => (e.hands ? (e.hands === 1 ? l.single : l.pair) : e.needs.includes('barbell') ? l.bar : []);

/** The next weight up or down that you can make. Without a list: the usual gym steps. */
export function stepWeight(kg: number, e: Exercise, l: Loads, direction: 1 | -1): number | null {
  const list = optionsFor(e, l);
  if (list.length) return (direction === 1 ? list.find((w) => w > kg + 0.01) : [...list].reverse().find((w) => w < kg - 0.01)) ?? null;
  const next = kg + direction * (e.needs.includes('machines') ? 5 : e.needs.includes('kettlebell') ? 4 : 2.5);
  return next > 0 ? next : null;
}

/** Heaviest weight you can make that is not above `kg`, or the lightest one you have. */
export function atMost(kg: number, e: Exercise, l: Loads): number {
  const list = optionsFor(e, l);
  if (list.length) return [...list].reverse().find((w) => w <= kg + 0.01) ?? list[0]!;
  return Math.max(0.5, Math.floor(kg * 2) / 2);
}

/** Plates for each end, or null when the weight is a fixed dumbbell or cannot be made. */
export function platesPerEnd(kg: number, e: Exercise, p: Gear): number[] | null {
  const bar = e.needs.includes('barbell');
  if (!bar && (!e.hands || p.dumbbell_weights_kg.some((w) => Math.abs(w - kg) < 0.01))) return null;
  const empty = bar ? p.barbell_kg : p.dumbbell_handle_kg;
  if (empty == null) return null;
  // Pounds are stored rounded, so allow a small difference.
  return [...perEnd(p.plates ?? [], e.hands === 2 ? 4 : 2)].find(([sum]) => Math.abs(empty + 2 * sum - kg) < 0.06)?.[1] ?? null;
}

// Two dumbbells may be logged as the weight of each or of both. Everything is compared per dumbbell.
export const toEach = (kg: number, e: Pick<Exercise, 'hands'> | undefined, basis: WeightBasis | null | undefined) => (e?.hands === 2 && basis === 'total' ? round(kg / 2, 3) : kg);
export const fromEach = (kg: number, e: Pick<Exercise, 'hands'> | undefined, basis: WeightBasis | null | undefined) => (e?.hands === 2 && basis === 'total' ? round(kg * 2, 2) : kg);
