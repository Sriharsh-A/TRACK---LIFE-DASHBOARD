import { addDays, daysBetween } from '@/features/fitness/domain/dates';
import { localDay } from './planner';
import type { Application, ApplicationStatus, CareerData } from './types';

export const STATUSES: readonly [ApplicationStatus, string][] = [
  ['saved', 'Saved'], ['applied', 'Applied'], ['assessment', 'Test'], ['interview', 'Interview'], ['offer', 'Offer'], ['rejected', 'Rejected'], ['ghosted', 'No answer'], ['withdrawn', 'Withdrawn'],
];
export const ACTIVE: readonly ApplicationStatus[] = ['saved', 'applied', 'assessment', 'interview', 'offer'];
const REPLIED: readonly ApplicationStatus[] = ['assessment', 'interview', 'offer', 'rejected'];

/** The fields to save when an application moves on. */
export function moveTo(a: Pick<Application, 'status' | 'history' | 'applied_on'>, status: ApplicationStatus, today: string): Pick<Application, 'status' | 'history' | 'applied_on'> {
  if (a.status === status) return { status, history: a.history, applied_on: a.applied_on };
  return { status, history: [...a.history, { status, on: today }], applied_on: a.applied_on ?? (status === 'saved' || status === 'withdrawn' ? null : today) };
}

const ever = (a: Application, list: readonly ApplicationStatus[]) => list.includes(a.status) || a.history.some((h) => list.includes(h.status));
export interface Funnel { sent: number; replied: number; interviews: number; offers: number }
export function funnel(applications: Application[]): Funnel {
  const sent = applications.filter((a) => a.applied_on);
  const count = (list: readonly ApplicationStatus[]) => sent.filter((a) => ever(a, list)).length;
  return { sent: sent.length, replied: count(REPLIED), interviews: count(['interview', 'offer']), offers: count(['offer']) };
}

export interface Attention { key: string; on: string; title: string; detail: string; urgent: boolean; to: 'application'; id: string }
/** What will not wait: interviews, deadlines, promised next steps and silence. Soonest first. */
export function attention(data: Pick<CareerData, 'applications' | 'interviews'>, today: string): Attention[] {
  const out: Attention[] = [];
  const add = (key: string, a: Application, on: string, detail: string, urgent = false) => out.push({ key, on, title: a.company, detail, urgent, to: 'application', id: a.id });
  for (const i of data.interviews) {
    const a = data.applications.find((x) => x.id === i.application_id);
    if (!a || i.outcome !== 'pending') continue;
    const on = localDay(i.scheduled_at);
    if (on < today) add(`i${i.id}`, a, on, 'How did the interview go?');
    else if (daysBetween(today, on) <= 14) add(`i${i.id}`, a, on, i.round_name || 'Interview', daysBetween(today, on) <= 2);
  }
  for (const a of data.applications) {
    if (!ACTIVE.includes(a.status)) continue;
    if (a.status === 'saved' && a.deadline_on) {
      const left = daysBetween(today, a.deadline_on);
      if (left >= 0 && left <= 7) add(`d${a.id}`, a, a.deadline_on, 'Apply before the deadline', left <= 2);
      else if (left < 0) add(`d${a.id}`, a, a.deadline_on, 'The deadline has passed. Apply or remove it.');
    }
    if (a.next_step_on && a.next_step_on <= addDays(today, 3)) add(`n${a.id}`, a, a.next_step_on, a.next_step || 'Next step', a.next_step_on <= today);
    else if (a.status === 'applied' && a.applied_on && !a.next_step_on && daysBetween(a.applied_on, today) >= 14) add(`f${a.id}`, a, addDays(a.applied_on, 14), 'Two weeks without an answer. Follow up once.');
  }
  return out.sort((x, y) => x.on.localeCompare(y.on));
}

/** A tidy link or null. Only web addresses are ever opened. */
export function cleanUrl(text: string): string | null | 'bad' {
  const t = text.trim();
  if (!t) return null;
  const url = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  return /^https?:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?(\?\S*)?$/i.test(url) && url.length <= 1000 ? url : 'bad';
}
