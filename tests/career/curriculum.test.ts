import { expect, it } from 'vitest';
import { MODULES, moduleBySlug, SKILL_SLUGS } from '@/features/career/domain/curriculum';
import { QUESTIONS } from '@/features/career/domain/interviewBank';
import { TEMPLATES } from '@/features/career/domain/projects';
import { CERT_IDEAS, JOB_BOARDS } from '@/features/career/domain/readiness';
import { RESOURCES } from '@/features/career/domain/resources';

it('has unique, storable names', () => {
  expect(moduleBySlug.size).toBe(MODULES.length);
  for (const m of MODULES) expect(m.slug).toMatch(/^[a-z0-9-]{2,60}$/);
  for (const s of SKILL_SLUGS) expect(s).toMatch(/^[a-z]{2,20}$/);
  for (const q of QUESTIONS) expect(q.slug).toMatch(/^[a-z0-9-]{2,60}$/);
  expect(new Set(QUESTIONS.map((q) => q.slug)).size).toBe(QUESTIONS.length);
});

it('gives every module goals, a specific exercise, an outcome and criteria', () => {
  for (const m of MODULES) {
    expect(m.goals.length, m.slug).toBeGreaterThanOrEqual(3);
    expect(m.learn.read.length, m.slug).toBeGreaterThan(0);
    expect(m.practice.text.length, m.slug).toBeGreaterThan(80);
    expect(m.practice.done.length, m.slug).toBeGreaterThanOrEqual(2);
    expect(m.practice.outcome, m.slug).toBeTruthy();
    expect(m.learn.minutes).toBeLessThanOrEqual(60);
  }
});

it('has fair questions: enough of them, four different answers and a reason', () => {
  for (const m of MODULES) {
    expect(m.quiz.length, m.slug).toBeGreaterThanOrEqual(m.tier === 'core' ? 4 : 3);
    for (const q of m.quiz) {
      expect(new Set(q.options).size, q.ask).toBe(4);
      expect(q.why).toBeTruthy();
    }
  }
});

it('ties projects to real modules and gives each step a criterion', () => {
  for (const t of TEMPLATES) {
    expect(moduleBySlug.get(t.after)?.skill, t.slug).toBe(t.skill);
    expect(moduleBySlug.get(t.after)?.tier).toBe(t.tier);
    expect(new Set(t.milestones.map((m) => m.key)).size).toBe(t.milestones.length);
    for (const m of t.milestones) expect(m.done && !m.key.includes(':')).toBe(true);
  }
});

it('uses every resource, and only https links', () => {
  const used = new Set<string>([...MODULES.flatMap((m) => [...m.learn.read, ...m.practice.read]), ...TEMPLATES.flatMap((t) => t.data), ...CERT_IDEAS.map((c) => c.link), ...JOB_BOARDS]);
  for (const [key, r] of Object.entries(RESOURCES)) expect(r.url, key).toMatch(/^https:\/\//);
  expect(Object.keys(RESOURCES).filter((k) => !used.has(k))).toEqual(['resumeGuide', 'star'].filter((k) => k in RESOURCES));
});
