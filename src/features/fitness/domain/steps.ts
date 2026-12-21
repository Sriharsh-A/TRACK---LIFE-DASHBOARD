/** One day from Health Connect's aggregate read. */
export interface StepGroup {
  startTime: string; // local date-time
  result: { COUNT_TOTAL: number; dataOrigins: string[] };
}
export interface DaySteps {
  date: string;
  steps: number;
}

/**
 * Health Connect's aggregate already counts overlapping steps from several apps once, using the
 * app order you set there. So: take its totals as they are, never add up apps or raw records.
 * A day with no contributing app has no data, which is not the same as zero steps.
 */
export function stepsByDay(groups: StepGroup[]): { days: DaySteps[]; sources: string[] } {
  const withData = groups.filter((g) => g.result.dataOrigins.length > 0);
  return {
    days: withData.map((g) => ({ date: g.startTime.slice(0, 10), steps: Math.round(g.result.COUNT_TOTAL) })),
    sources: [...new Set(withData.flatMap((g) => g.result.dataOrigins))],
  };
}

const SOURCES: Record<string, string> = {
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.fitbit.FitbitMobile': 'Fitbit',
  android: 'This phone',
};
export const sourceName = (pkg: string) => SOURCES[pkg] ?? pkg;
