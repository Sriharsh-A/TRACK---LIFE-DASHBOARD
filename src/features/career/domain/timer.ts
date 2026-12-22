/** The study timer. It counts from saved times, so it is right after the app was closed. */
export interface Timer {
  key: string;
  title: string;
  /** Finished stretches, in milliseconds. */
  ms: number;
  /** Start of the running stretch. null = paused. */
  since: number | null;
}
export const elapsed = (t: Timer | null, now: number) => (t ? t.ms + (t.since === null ? 0 : Math.max(0, now - t.since)) : 0);
export const pause = (t: Timer, now: number): Timer => ({ ...t, ms: elapsed(t, now), since: null });
export const resume = (t: Timer, now: number): Timer => (t.since === null ? { ...t, since: now } : t);
export function parseTimer(text: string | null): Timer | null {
  try {
    const t = JSON.parse(text || 'null') as Timer | null;
    return t && typeof t.key === 'string' && t.key && Number.isFinite(t.ms) && (t.since === null || Number.isFinite(t.since)) ? t : null;
  } catch {
    return null;
  }
}
/** Longer than this without a pause was probably forgotten. */
export const FORGOTTEN_MS = 3 * 3600_000;
export function face(ms: number): string {
  const s = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}
