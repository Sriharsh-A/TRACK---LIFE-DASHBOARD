/** Calendar dates as 'YYYY-MM-DD' in the phone's own time zone. Never derived from UTC. */
export function dateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export function addDays(key: string, days: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}

/** Whole days from a to b. Rounds away daylight-saving hours. */
export function daysBetween(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

export const weekday = (key: string) => fromKey(key).getDay();

/** Monday of the week containing `key`. */
export const weekStart = (key: string) => addDays(key, -((weekday(key) + 6) % 7));

export function ageOn(birth: string, today: string): number {
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = today.split('-').map(Number);
  return y! - by! - (m! < bm! || (m === bm && d! < bd!) ? 1 : 0);
}

/** Build a date from typed day/month/year. Null if it is not a real past date. */
export function parseDate(day: string, month: string, year: string, today: string): string | null {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null;
  const key = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return dateKey(fromKey(key)) === key && key < today && Number(year) > 1900 ? key : null;
}

export const shortDate = (key: string) => fromKey(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const weekdayName = (key: string) => fromKey(key).toLocaleDateString('en-IN', { weekday: 'long' });
