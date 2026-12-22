import { addDays, daysBetween } from '@/features/fitness/domain/dates';
import { modulesOf, moduleBySlug, SKILL_SLUGS, type Module, type SkillSlug } from './curriculum';
import type { Assessment, CareerData } from './types';

/**
 * Studying something is not the same as being able to do it, so TRACK keeps them apart.
 * claimed: you say you know it. studied: read. practised: exercise finished.
 * checked: check passed, but no exercise here. proven: exercise finished and check passed.
 * kept: still passed at least a week later.
 */
export type Evidence = 'none' | 'claimed' | 'studied' | 'practised' | 'checked' | 'proven' | 'kept';
export const EVIDENCE_LABEL: Record<Evidence, string> = {
  none: 'Not started', claimed: 'You know it, not checked yet', studied: 'Studied', practised: 'Practised', checked: 'Check passed', proven: 'Proven', kept: 'Proven and kept',
};
/** Days until the next review after 1, 2, 3… passes in a row. */
export const REVIEW_AFTER = [3, 7, 21, 60, 120] as const;
const AFTER_FAIL = 2;
/** One mistake in three or four questions is fine, in a review with two it is not. */
export const passed = (a: Pick<Assessment, 'score' | 'max_score'>) => a.max_score > 0 && a.score * 3 >= a.max_score * 2;

/** From this rating on, you go straight to the checks. A failed check brings the module back. */
export const KNOWS = 3;

export interface ModuleState {
  module: Module;
  learned: boolean;
  practised: boolean;
  claimed: boolean;
  skipped: boolean;
  /** The latest check or review failed. */
  weak: boolean;
  /** How often the first check failed. */
  failed: number;
  passes: number;
  /** Nothing left to plan except reviews. */
  complete: boolean;
  reviewOn: string | null;
  evidence: Evidence;
}

export function moduleStates(data: CareerData): Map<string, ModuleState> {
  const done = new Set(data.tasks.filter((t) => t.status === 'done').map((t) => t.task_key));
  const rows = new Map(data.modules.map((m) => [m.slug, m]));
  const knows = new Set(data.skills.filter((s) => s.current_level >= KNOWS).map((s) => s.slug));
  const tests = new Map<string, Assessment[]>();
  for (const a of data.assessments) if (a.module_slug && a.kind !== 'placement') tests.set(a.module_slug, [...(tests.get(a.module_slug) ?? []), a]);
  return new Map([...moduleBySlug.values()].map((module) => {
    const { slug } = module;
    const row = rows.get(slug);
    const list = (tests.get(slug) ?? []).sort((a, b) => a.taken_on.localeCompare(b.taken_on) || a.taken_at.localeCompare(b.taken_at));
    const learned = done.has(`learn:${slug}`);
    const practised = done.has(`practice:${slug}`);
    const claimed = !!row?.known_source || (module.tier === 'core' && knows.has(module.skill));
    const skipped = row?.status === 'skipped';
    const firstPass = list.find(passed);
    const last = list[list.length - 1];
    let passes = 0;
    for (let i = list.length - 1; i >= 0 && passed(list[i]!); i--) passes++;
    const failed = firstPass ? 0 : list.length;
    const kept = !!firstPass && !!last && passed(last) && daysBetween(firstPass.taken_on, last.taken_on) >= 7;
    const evidence: Evidence = firstPass ? (kept ? 'kept' : practised ? 'proven' : 'checked') : practised ? 'practised' : learned ? 'studied' : claimed ? 'claimed' : 'none';
    return [slug, {
      module, learned, practised, claimed, skipped, failed, passes, evidence,
      weak: !!last && !passed(last),
      complete: !!firstPass || skipped,
      reviewOn: firstPass && last ? addDays(last.taken_on, passes ? REVIEW_AFTER[Math.min(passes, REVIEW_AFTER.length) - 1]! : AFTER_FAIL) : null,
    }];
  }));
}

export type Stage = 'new' | 'learning' | 'working' | 'demonstrated';
export const STAGE_LABEL: Record<Stage, string> = { new: 'Not started', learning: 'Learning', working: 'Working knowledge', demonstrated: 'Demonstrated in a project' };

export interface SkillProgress {
  slug: SkillSlug;
  total: number;
  /** Modules with a passed check. */
  passed: number;
  /** Modules studied or practised, check still open. */
  open: number;
  share: number;
  stage: Stage;
  /** Finished projects that use this skill. */
  projects: number;
  weak: string[];
}

export function skillProgress(data: CareerData, states = moduleStates(data)): SkillProgress[] {
  const finished = data.projects.filter((p) => p.status === 'completed' || p.status === 'published');
  return SKILL_SLUGS.map((slug) => {
    // A skill is judged by what an internship needs. Skills without core modules are judged by all of theirs.
    const own = modulesOf(slug);
    const core = own.filter((m) => m.tier === 'core');
    const list = (core.length ? core : own).map((m) => states.get(m.slug)!).filter((s) => !s.skipped);
    const ok = list.filter((s) => s.complete).length;
    const open = list.filter((s) => !s.complete && (s.learned || s.practised)).length;
    const projects = finished.filter((p) => p.skill_slugs.includes(slug)).length;
    const share = list.length ? ok / list.length : 0;
    const stage: Stage = share >= 0.8 && projects ? 'demonstrated' : share >= 0.6 ? 'working' : ok || open ? 'learning' : 'new';
    return { slug, total: list.length, passed: ok, open, share, stage, projects, weak: own.filter((m) => states.get(m.slug)!.weak).map((m) => m.slug) };
  });
}

/** Leitner boxes for your own cards: known cards come back later and later. */
export const CARD_DAYS = [1, 3, 7, 16, 35, 90] as const;
export function nextCard(box: number, knew: boolean, today: string): { box: number; due_on: string } {
  const next = knew ? Math.min(box + 1, CARD_DAYS.length - 1) : 0;
  return { box: next, due_on: addDays(today, CARD_DAYS[next]!) };
}

/** The same options in a different order each time, so you learn the answer and not its place. */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9;
    const j = ((h ^ (h >>> 13)) >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
