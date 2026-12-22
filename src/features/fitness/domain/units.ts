import type { UnitSystem } from './types';

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;
export const round = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round((n + Number.EPSILON) * f) / f;
};

export const weightUnit = (u: UnitSystem) => (u === 'imperial' ? 'lb' : 'kg');
export const lengthUnit = (u: UnitSystem) => (u === 'imperial' ? 'in' : 'cm');
export const toDisplayWeight = (kg: number, u: UnitSystem) => round(u === 'imperial' ? kg / KG_PER_LB : kg, 1);
export const fromDisplayWeight = (v: number, u: UnitSystem) => round(u === 'imperial' ? v * KG_PER_LB : v, 2);
export const toDisplayLength = (cm: number, u: UnitSystem) => round(u === 'imperial' ? cm / CM_PER_IN : cm, 1);
export const fromDisplayLength = (v: number, u: UnitSystem) => round(u === 'imperial' ? v * CM_PER_IN : v, 1);
/** Training weights keep a second decimal, because plates come in 1.25 kg. */
export const toDisplayLoad = (kg: number, u: UnitSystem) => (u === 'imperial' ? toDisplayWeight(kg, u) : round(kg, 2));
/** Two decimals in both units, so equipment weights survive switching back and forth. */
export const toExactLoad = (kg: number, u: UnitSystem) => round(u === 'imperial' ? kg / KG_PER_LB : kg, 2);
export const formatLoad = (kg: number, u: UnitSystem) => `${toDisplayLoad(kg, u)} ${weightUnit(u)}`;
export const formatWeight = (kg: number, u: UnitSystem) => `${toDisplayWeight(kg, u)} ${weightUnit(u)}`;

export function cmToFeet(cm: number): { feet: number; inches: number } {
  const total = Math.round(cm / CM_PER_IN);
  return { feet: Math.floor(total / 12), inches: total % 12 };
}
export const feetToCm = (feet: number, inches: number) => round((feet * 12 + inches) * CM_PER_IN, 1);

/** Accepts "72.5" and "72,5". Null for anything that is not a plain number. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : null;
}
