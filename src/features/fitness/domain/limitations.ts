import type { Limitation } from './types';

/** What an exercise stresses. An exercise carrying any avoided tag is never offered. */
export const STRESS_TAGS = {
  knee: 'Bending or loading the knees',
  hip: 'Deep or loaded hip movement',
  ankle: 'Loading the ankles',
  lower_back: 'Loading or bending the lower back',
  neck: 'Strain on the neck',
  shoulder: 'Loading the shoulders',
  overhead: 'Lifting overhead',
  elbow: 'Loading the elbows',
  wrist: 'Gripping, or weight on the wrists',
  impact: 'Jumping and impact',
  high_exertion: 'Very hard effort',
} as const;
export type StressTag = keyof typeof STRESS_TAGS;

export const BODY_AREAS: { id: string; label: string; avoid: StressTag[] }[] = [
  { id: 'knee', label: 'Knee', avoid: ['knee', 'impact'] },
  { id: 'lower_back', label: 'Lower back', avoid: ['lower_back', 'impact'] },
  { id: 'shoulder', label: 'Shoulder', avoid: ['shoulder', 'overhead'] },
  { id: 'neck', label: 'Neck', avoid: ['neck', 'overhead'] },
  { id: 'hip', label: 'Hip', avoid: ['hip', 'impact'] },
  { id: 'ankle', label: 'Ankle or foot', avoid: ['ankle', 'impact'] },
  { id: 'elbow', label: 'Elbow', avoid: ['elbow'] },
  { id: 'wrist', label: 'Wrist or hand', avoid: ['wrist'] },
  { id: 'medical', label: 'Heart, breathing or blood pressure', avoid: ['high_exertion', 'impact'] },
  { id: 'other', label: 'Something else', avoid: [] },
];

/**
 * All severities exclude, by design: a mild injury is still an injury. Tags for the body area are
 * added even if the stored row lacks them. A severe one also rules out impact and very hard effort.
 * A movement comes back only when you confirmed that a professional cleared it, and only for that limitation.
 */
export function avoidedTags(limitations: Limitation[]): Set<string> {
  const tags = new Set<string>();
  for (const l of limitations) {
    if (!l.active) continue;
    const cleared = new Set(l.cleared_on ? l.cleared_tags : []);
    blockedBy(l).forEach((t) => { if (!cleared.has(t)) tags.add(t); });
  }
  return tags;
}
/** Everything a limitation rules out before any clearance. */
export function blockedBy(l: Pick<Limitation, 'body_area' | 'avoid_tags' | 'severity'>): string[] {
  const area = BODY_AREAS.find((a) => a.id === l.body_area)?.avoid ?? [];
  return [...new Set([...area, ...l.avoid_tags, ...(l.severity === 'severe' ? ['impact', 'high_exertion'] : [])])];
}

/** Free text cannot be interpreted safely, so "something else" must name what to avoid. */
export function limitationProblem(area: string, tags: string[]): string | null {
  if (!BODY_AREAS.some((a) => a.id === area)) return 'Choose a body area.';
  if (area === 'other' && tags.length === 0) return 'Choose at least one movement to avoid, so TRACK knows what to leave out.';
  return null;
}
