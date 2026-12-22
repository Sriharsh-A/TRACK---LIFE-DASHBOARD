import type { ResourceKey } from '../resources';

export const SKILL_SLUGS = ['excel', 'sql', 'powerbi', 'viz', 'business', 'python', 'pandas', 'stats', 'cleaning'] as const;
export type SkillSlug = (typeof SKILL_SLUGS)[number];

/** core: needed for an internship. job: deeper, for a full-time role. */
export type Tier = 'core' | 'job';

export interface Question {
  ask: string;
  /** The first option is the right one. The screen shuffles them. */
  options: readonly [string, string, string, string];
  why: string;
}

export interface Module {
  slug: string;
  skill: SkillSlug;
  tier: Tier;
  title: string;
  goals: readonly string[];
  learn: { minutes: number; text: string; read: readonly ResourceKey[] };
  practice: { minutes: number; text: string; read: readonly ResourceKey[]; /** You are finished when all of these are true. */ done: readonly string[]; outcome: string };
  quiz: readonly Question[];
}

/** [question, right answer, wrong, wrong, wrong, why] */
type Q = readonly [string, string, string, string, string, string];
export interface Draft {
  slug: string;
  tier?: Tier;
  title: string;
  goals: readonly string[];
  learn: readonly [minutes: number, text: string, ...read: ResourceKey[]];
  practice: readonly [minutes: number, text: string, ...read: ResourceKey[]];
  done: readonly string[];
  outcome: string;
  quiz: readonly Q[];
}
export function track(skill: SkillSlug, tier: Tier, drafts: readonly Draft[]): Module[] {
  return drafts.map((d) => {
    const [minutes, text, ...read] = d.learn;
    const [pMinutes, pText, ...pRead] = d.practice;
    return {
      slug: d.slug, skill, tier: d.tier ?? tier, title: d.title, goals: d.goals,
      learn: { minutes, text, read },
      practice: { minutes: pMinutes, text: pText, read: pRead, done: d.done, outcome: d.outcome },
      quiz: d.quiz.map(([ask, a, b, c, e, why]) => ({ ask, options: [a, b, c, e] as const, why })),
    };
  });
}
