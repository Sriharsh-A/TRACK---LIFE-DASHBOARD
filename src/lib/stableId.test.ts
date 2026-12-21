import { expect, it } from 'vitest';
import { stableId } from './stableId';

it('never changes: stored rows depend on it', () => {
  expect(stableId('exercise', 'goblet_squat')).toMatchInlineSnapshot(`"77bd0b85-c8af-8936-9223-1bb0e8ed97de"`);
  expect(stableId('a', 'bc')).not.toBe(stableId('ab', 'c'));
  expect(stableId('x', 1)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const ids = new Set(Array.from({ length: 20000 }, (_, i) => stableId('u', i)));
  expect(ids.size).toBe(20000);
});
