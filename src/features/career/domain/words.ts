import { fromKey } from '@/features/fitness/domain/dates';
import type { Forecast } from './planner';

/** Day with its year when it is not this year. */
export const longDate = (key: string) => fromKey(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** What the forecast means, in plain words. No promises: it only says how the work fits the time. */
export function verdictText(f: Forecast): string {
  const finish = f.finish ? longDate(f.finish) : null;
  switch (f.verdict) {
    case 'done': return 'Core work is finished. Keep reviewing, applying and building.';
    case 'no_date': return finish ? `At your pace the core work ends around ${finish}. Add a target date to compare.` : 'Add a target date to see whether your plan fits.';
    case 'no_time': return 'You have no study time planned, so nothing can move. Set your weekly hours.';
    case 'on_track': return `On track. At your pace the core work ends around ${finish}.`;
    case 'tight': return `At your pace the core work ends around ${finish}, less than a week before your date. A few missed days would break it.`;
    case 'late': {
      const start = f.daysLeft !== null && f.daysLeft <= 0 ? 'Your target date has passed.' : finish ? `At your pace the core work ends around ${finish}, after your target.` : 'At your pace the core work does not fit before your target.';
      const fix = f.daysLeft !== null && f.daysLeft <= 0 ? 'Set a new date.' : f.perDay ? `It would fit with about ${f.perDay} minutes on each study day instead of ${f.nowPerDay}. Or move the date, or drop topics.` : 'Even four hours a day would not be enough. Move the date, or drop topics that matter less.';
      return `${start} ${fix}`;
    }
  }
}
