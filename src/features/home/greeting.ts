export function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Whole days from `from` to `to` (calendar days, local time). */
export function daysUntil(to: Date, from: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** "Tuesday 22 December" */
export function formatDay(date: Date): string {
  return `${date.toLocaleDateString('en-IN', { weekday: 'long' })} ${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}`;
}
