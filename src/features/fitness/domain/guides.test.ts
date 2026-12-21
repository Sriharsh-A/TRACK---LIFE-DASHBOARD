import { expect, it } from 'vitest';
import { EXERCISES } from './exercises';
import { GUIDES, instructionsFor } from './guides';

it('has a complete guide for every exercise, and none left over', () => {
  expect(Object.keys(GUIDES).sort()).toEqual(EXERCISES.map((e) => e.slug).sort());
  for (const e of EXERCISES) {
    const i = instructionsFor(e);
    expect(i.muscles.length, e.slug).toBeGreaterThan(0);
    expect(i.equipment.length, e.slug).toBeGreaterThanOrEqual(Math.max(1, e.needs.length));
    expect(i.steps.length, e.slug).toBeGreaterThanOrEqual(3);
    expect(i.mistakes.length, e.slug).toBeGreaterThanOrEqual(2);
    expect(i.safety.length, e.slug).toBeGreaterThanOrEqual(2);
    for (const list of [i.steps, i.mistakes, i.safety, i.equipment]) expect(new Set(list).size, e.slug).toBe(list.length);
    for (const line of [i.start, i.breathing, ...i.steps, ...i.mistakes, ...i.safety]) expect(line, e.slug).toMatch(/^[A-Z].{3,}\.$/);
  }
});

it('warns about the band on every band exercise, and tells one-sided exercises to switch', () => {
  for (const e of EXERCISES) {
    if (e.needs.includes('bands')) expect(instructionsFor(e).safety.join(' '), e.slug).toContain('Check the band');
    if (e.perSide) expect(instructionsFor(e).steps.join(' '), e.slug).toMatch(/switch/i);
  }
});
