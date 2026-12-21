import { expect, it } from 'vitest';
import { initialForm, readAll, readStep, switchUnit, type SetupForm } from './setup';

const TODAY = '2026-12-21';
const form: SetupForm = {
  ...initialForm(null, null, null), day: '5', month: '5', year: '1995', country: 'India', cm: '175', weight: '80', target: '72', activity: 'light', goals: ['lose_fat'], level: 'beginner',
  location: 'home', mode: 'home', days: [5, 1], minutes: '40', equipment: ['dumbbells'], dumbbells: '10, 5 7.5', space: 'compact', steps: '9000',
};
const problem = (step: Parameters<typeof readStep>[0], over: Partial<SetupForm>) => readStep(step, { ...form, ...over }, TODAY).problem;

it('starts empty: nothing about you is assumed', () => {
  expect(initialForm(null, null, null)).toMatchObject({ day: '', country: '', cm: '', weight: '', goals: [], days: [], mode: null, steps: '' });
  expect(readAll(initialForm(null, null, null), TODAY)).toMatchObject({ step: 'about' });
});
it('reads a complete form in metric', () => {
  expect(readAll(form, TODAY)).toMatchObject({ step: null, values: { profile: { date_of_birth: '1995-05-05' }, weightKg: 80, fitness: { height_cm: 175, target_weight_kg: 72, workout_days: [1, 5], dumbbell_weights_kg: [5, 7.5, 10] } } });
});
it('converts typed values when units change, and back', () => {
  const lb = switchUnit(form, 'imperial');
  expect(lb).toMatchObject({ weight: '176.4', feet: '5', inches: '9' });
  expect(switchUnit(lb, 'metric')).toMatchObject({ weight: '80', target: '72' });
});
it('refuses unhealthy targets but lets an underweight person aim up', () => {
  expect(problem('body', { target: '50' })).toMatch(/healthy range/);
  expect(problem('body', { weight: '50', target: '55' })).toBeNull();
  expect(problem('body', { target: '' })).toBeNull();
});
it('explains what is missing', () => {
  expect(problem('about', { month: '13' })).not.toBeNull();
  expect(problem('training', { days: [] })).not.toBeNull();
  expect(problem('training', { minutes: '500' })).not.toBeNull();
  expect(problem('equipment', { dumbbells: '5, heavy' })).not.toBeNull();
  expect(problem('equipment', { mode: 'dumbbell', equipment: [] })).not.toBeNull();
  expect(problem('lifestyle', { steps: '' })).not.toBeNull();
});
