import type { Href } from 'expo-router';
import type { PlanTask } from './planner';

/** Where a planned task is done. */
export function taskHref(t: Pick<PlanTask, 'kind' | 'key' | 'module' | 'slugs'>): Href {
  if (t.kind === 'check') return { pathname: '/work/quiz', params: { kind: 'check', module: t.module! } };
  if (t.kind === 'review') return '/work/revision';
  if (t.kind === 'apply') return '/work/applications';
  return { pathname: '/work/task', params: { key: t.key } };
}
