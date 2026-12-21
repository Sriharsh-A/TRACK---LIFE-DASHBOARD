import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** Expo Router shows every file in src/app, even ones not listed. A route outside the guards would skip the lock. */
it('lists every top-level route inside a guard', () => {
  const layout = readFileSync('src/app/_layout.tsx', 'utf8');
  const guards = [...layout.matchAll(/<Stack\.Protected guard=\{access === '([\w-]+)'\}>([\s\S]*?)<\/Stack\.Protected>/g)];
  const guarded = new Map(guards.flatMap(([, access, body]) => [...body!.matchAll(/name="([^"]+)"/g)].map((m) => [m[1]!, access!] as const)));
  const routes = readdirSync('src/app').filter((f) => f !== '_layout.tsx').map((f) => f.replace(/\.tsx$/, ''));
  expect([...guarded.keys()].sort()).toEqual(routes.sort());
  for (const route of routes) if (!['sign-in', 'unlock'].includes(route)) expect(guarded.get(route)).toBe('app');
});

it('protects previews and covers the app in the background', () => {
  const layout = readFileSync('src/app/_layout.tsx', 'utf8');
  expect(layout).toMatch(/^setCaptureBlocked\(true\);/m); // at start, not after an effect
  expect(layout).toContain('useScreenPrivacy(access)');
  expect(layout.indexOf('{covered ?')).toBeGreaterThan(layout.indexOf('</Stack>')); // drawn on top
});
