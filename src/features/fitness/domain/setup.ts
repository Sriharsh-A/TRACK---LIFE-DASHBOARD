import { minHealthyWeight } from './body';
import { ageOn, parseDate } from './dates';
import type { Ability, FitnessProfile, HealthFlag, Limitation, Plate, Profile, UnitSystem, WeightBasis } from './types';
import { cmToFeet, feetToCm, formatWeight, fromDisplayWeight, parseNumber, toExactLoad, toDisplayWeight } from './units';

/** What you type, exactly as typed. Turned into stored values only when a step is valid. */
export interface SetupForm {
  unit: UnitSystem;
  day: string; month: string; year: string;
  country: string;
  sex: FitnessProfile['sex'];
  cm: string; feet: string; inches: string;
  weight: string;
  target: string;
  activity: FitnessProfile['activity_level'] | null;
  /** null = not answered yet. */
  health: HealthFlag[] | null;
  /** The day you said a doctor cleared you. */
  cleared: string | null;
  ability: Ability;
  goals: FitnessProfile['goals'];
  level: FitnessProfile['fitness_level'];
  location: FitnessProfile['workout_location'];
  mode: FitnessProfile['training_mode'] | null;
  split: FitnessProfile['split'];
  days: number[];
  minutes: string;
  equipment: FitnessProfile['equipment'];
  dumbbells: string;
  dumbbellCount: 1 | 2;
  /** Empty adjustable handle and barbell. Left blank when you do not have or know it. */
  handle: string;
  barbell: string;
  /** "2.5 x 4, 1.25 x 4": weight and how many you own. */
  plates: string;
  basis: WeightBasis | null;
  space: FitnessProfile['workout_space'];
  steps: string;
  diet: string[];
  limitations: Omit<Limitation, 'id' | 'active'>[];
}
export const STEPS = ['about', 'body', 'health', 'goals', 'ability', 'training', 'equipment', 'lifestyle', 'limitations'] as const;
export type SetupStep = (typeof STEPS)[number];

/** These need a doctor's word before TRACK plans hard training. */
export const needsClearance = (flags: HealthFlag[]) => flags.some((f) => f !== 'eating_disorder');
const plateText = (plates: Plate[], u: UnitSystem) => plates.map((p) => `${toExactLoad(p.kg, u)} x ${p.count}`).join(', ');

/** null when something in the list cannot be read. */
export function parsePlates(typed: string, unit: UnitSystem): Plate[] | null {
  const out = new Map<number, number>();
  for (const part of typed.split(/[;,\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^(\d+(?:\.\d+)?)\s*(?:kg|lb)?\s*[x×*]\s*(\d{1,2})$/i.exec(part);
    const kg = m ? fromDisplayWeight(Number(m[1]), unit) : 0;
    if (!m || kg <= 0 || kg > 50 || Number(m[2]) < 1) return null;
    out.set(kg, (out.get(kg) ?? 0) + Number(m[2]));
  }
  return [...out].map(([kg, count]) => ({ kg, count })).sort((a, b) => b.kg - a.kg);
}

const text = (n: number | null | undefined) => (n == null ? '' : String(n));

export function initialForm(profile: Profile | null, f: FitnessProfile | null, weightKg: number | null): SetupForm {
  const [year = '', month = '', day = ''] = (profile?.date_of_birth ?? '').split('-');
  const unit = f?.unit_system ?? 'metric';
  const feet = f?.height_cm ? cmToFeet(f.height_cm) : null;
  return {
    unit, day, month, year, country: profile?.country ?? '', sex: f?.sex ?? null,
    cm: text(f?.height_cm), feet: text(feet?.feet), inches: text(feet?.inches),
    weight: weightKg ? text(toDisplayWeight(weightKg, unit)) : '', target: f?.target_weight_kg ? text(toDisplayWeight(f.target_weight_kg, unit)) : '',
    activity: f?.setup_completed_at ? f.activity_level : null, health: f?.health_flags ?? null, cleared: f?.health_cleared_on ?? null, ability: f?.ability ?? {}, goals: f?.goals ?? [], level: f?.fitness_level ?? null, location: f?.workout_location ?? null,
    mode: f?.setup_completed_at ? f.training_mode : null, split: f?.split ?? 'auto', days: f?.workout_days ?? [], minutes: text(f?.preferred_minutes),
    equipment: f?.equipment ?? [], dumbbells: (f?.dumbbell_weights_kg ?? []).map((w) => toExactLoad(w, unit)).join(', '), dumbbellCount: f?.dumbbell_count === 1 ? 1 : 2,
    handle: f?.dumbbell_handle_kg ? text(toExactLoad(f.dumbbell_handle_kg, unit)) : '', barbell: f?.barbell_kg ? text(toExactLoad(f.barbell_kg, unit)) : '',
    plates: plateText(f?.plates ?? [], unit), basis: f?.dumbbell_basis ?? null, space: f?.workout_space ?? null,
    steps: f?.setup_completed_at ? text(f.daily_step_target) : '', diet: f?.diet_preferences ?? [], limitations: [],
  };
}

/** Change units and convert what is already typed. */
export function switchUnit(f: SetupForm, unit: UnitSystem): SetupForm {
  if (unit === f.unit) return f;
  const convert = (show: typeof toDisplayWeight) => (t: string) => {
    const n = parseNumber(t);
    return n === null ? t : String(show(fromDisplayWeight(n, f.unit), unit));
  };
  const weight = convert(toDisplayWeight);
  const load = convert(toExactLoad);
  const plates = parsePlates(f.plates, f.unit);
  const cm = heightOf(f);
  const feet = cm ? cmToFeet(cm) : null;
  return {
    ...f, unit, weight: weight(f.weight), target: weight(f.target), dumbbells: f.dumbbells.split(/[,\s]+/).filter(Boolean).map(load).join(', '),
    handle: load(f.handle), barbell: load(f.barbell), plates: plates ? plateText(plates, unit) : f.plates,
    cm: text(cm), feet: text(feet?.feet), inches: text(feet?.inches),
  };
}

function heightOf(f: SetupForm): number | null {
  if (f.unit === 'metric') return parseNumber(f.cm);
  const [ft, inch] = [parseNumber(f.feet), f.inches.trim() ? parseNumber(f.inches) : 0];
  return ft === null || inch === null || inch >= 12 ? null : feetToCm(ft, inch);
}

export interface StepValues {
  profile?: Pick<Profile, 'date_of_birth' | 'country'>;
  fitness?: Partial<FitnessProfile>;
  weightKg?: number;
}
export type StepResult = { problem: string } | { problem: null; values: StepValues };
const no = (problem: string): StepResult => ({ problem });
const ok = (values: StepValues): StepResult => ({ problem: null, values });

export function readStep(step: SetupStep, f: SetupForm, today: string): StepResult {
  switch (step) {
    case 'about': {
      const dob = parseDate(f.day.trim(), f.month.trim(), f.year.trim(), today);
      if (!dob) return no('Enter your date of birth as day, month and four-digit year.');
      if (ageOn(dob, today) < 13) return no('TRACK’s fitness plans are for ages 13 and up. Check the year.');
      if (!f.country.trim()) return no('Enter your country.');
      return ok({ profile: { date_of_birth: dob, country: f.country.trim() }, fitness: { sex: f.sex, unit_system: f.unit } });
    }
    case 'body': {
      const height = heightOf(f);
      if (height === null || height < 100 || height > 250) return no('Enter your height. Check the number and the unit.');
      const w = parseNumber(f.weight);
      const kg = w === null ? null : fromDisplayWeight(w, f.unit);
      if (kg === null || kg < 25 || kg > 350) return no('Enter your current weight. Check the number and the unit.');
      let target: number | null = null;
      if (f.target.trim()) {
        const t = parseNumber(f.target);
        target = t === null ? null : fromDisplayWeight(t, f.unit);
        if (target === null || target > 350) return no('Check your target weight.');
        const least = minHealthyWeight(height);
        if (target < least && target < kg) return no(`That target is below the healthy range for your height. The lowest TRACK plans for is ${formatWeight(least, f.unit)}.`);
      }
      if (!f.activity) return no('Choose how active your normal day is.');
      return ok({ weightKg: kg, fitness: { height_cm: height, target_weight_kg: target, activity_level: f.activity, unit_system: f.unit } });
    }
    case 'health':
      if (!f.health) return no('Choose what applies, or "None of these".');
      return ok({ fitness: { health_flags: f.health, health_cleared_on: needsClearance(f.health) ? f.cleared : null } });
    case 'ability':
      return ok({ fitness: { ability: f.ability } });
    case 'goals':
      if (!f.goals.length) return no('Choose at least one goal.');
      if (!f.level) return no('Choose your experience.');
      return ok({ fitness: { goals: f.goals, fitness_level: f.level } });
    case 'training': {
      const minutes = parseNumber(f.minutes);
      if (!f.location) return no('Choose where you train.');
      if (!f.mode) return no('Choose the kind of workout to plan.');
      if (!f.days.length) return no('Choose at least one workout day.');
      if (minutes === null || minutes < 10 || minutes > 120) return no('Enter a workout length between 10 and 120 minutes.');
      return ok({ fitness: { workout_location: f.location, training_mode: f.mode, workout_days: [...f.days].sort(), preferred_minutes: Math.round(minutes), split: f.split } });
    }
    case 'equipment': {
      const parts = f.dumbbells.split(/[,;\s]+/).filter(Boolean).map(parseNumber);
      if (parts.some((n) => n === null || n <= 0 || n > 250)) return no('List dumbbell weights as numbers, for example 5, 7.5, 10.');
      const weights = [...new Set(parts.map((n) => fromDisplayWeight(n!, f.unit)))].sort((a, b) => a - b);
      if (f.mode === 'dumbbell' && !f.equipment.includes('dumbbells')) return no('You chose dumbbell workouts, so select Dumbbells here.');
      if (!f.space) return no('Choose how much space you have.');
      const has = { db: f.equipment.includes('dumbbells'), bar: f.equipment.includes('barbell') };
      const [handle, bar] = [f.handle, f.barbell].map((t) => (t.trim() ? parseNumber(t) : null));
      const [handleKg, barKg] = [handle, bar].map((n) => (n == null ? null : fromDisplayWeight(n, f.unit)));
      if (has.db && f.handle.trim() && (handleKg == null || handleKg <= 0 || handleKg > 20)) return no('Check the weight of the empty dumbbell handle.');
      if (has.bar && f.barbell.trim() && (barKg == null || barKg < 1 || barKg > 50)) return no('Check the weight of the empty barbell.');
      const plates = has.db || has.bar ? parsePlates(f.plates, f.unit) : [];
      if (!plates) return no('List plates as weight x how many, for example 2.5 x 4, 1.25 x 4.');
      return ok({
        fitness: {
          equipment: f.equipment, dumbbell_weights_kg: has.db ? weights : [], workout_space: f.space, dumbbell_count: f.dumbbellCount, dumbbell_handle_kg: has.db ? handleKg! : null,
          barbell_kg: has.bar ? barKg! : null, plates, dumbbell_basis: has.db && f.dumbbellCount === 2 ? f.basis : null,
        },
      });
    }
    case 'lifestyle': {
      const steps = parseNumber(f.steps);
      if (steps === null || steps < 1000 || steps > 50_000) return no('Enter a daily step goal between 1,000 and 50,000.');
      return ok({ fitness: { daily_step_target: Math.round(steps), diet_preferences: f.diet } });
    }
    case 'limitations':
      return ok({});
  }
}

/** All steps together. Returns the first step that still needs attention. */
export function readAll(f: SetupForm, today: string): { step: SetupStep; problem: string } | { step: null; values: Required<StepValues> } {
  const values: Required<StepValues> = { profile: { date_of_birth: null, country: '' }, fitness: {}, weightKg: 0 };
  for (const step of STEPS) {
    const r = readStep(step, f, today);
    if (r.problem !== null) return { step, problem: r.problem };
    if (r.values.profile) values.profile = r.values.profile;
    if (r.values.weightKg) values.weightKg = r.values.weightKg;
    Object.assign(values.fitness, r.values.fitness);
  }
  return { step: null, values };
}
