import { Platform } from 'react-native';
import { addDays, dateKey, fromKey } from '@/features/fitness/domain/dates';
import type { StepGroup } from '@/features/fitness/domain/steps';

export type HealthStatus =
  | 'unavailable' // no Health Connect on this phone
  | 'needs-update' // installed, but too old
  | 'needs-build' // this TRACK build does not contain the integration
  | 'not-granted'
  | 'connected';

type Lib = typeof import('react-native-health-connect');
/** Loaded on demand: the library throws on import when the native part is missing. */
async function lib(): Promise<Lib | null> {
  if (Platform.OS !== 'android') return null;
  try {
    return await import('react-native-health-connect');
  } catch {
    return null;
  }
}

const STEPS = [{ accessType: 'read' as const, recordType: 'Steps' as const }];
const hasSteps = (granted: { accessType: string; recordType: string }[]) => granted.some((p) => p.recordType === 'Steps' && p.accessType === 'read');

export async function healthStatus(): Promise<HealthStatus> {
  const hc = await lib();
  if (!hc) return Platform.OS === 'android' ? 'needs-build' : 'unavailable';
  const sdk = await hc.getSdkStatus();
  if (sdk === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needs-update';
  if (sdk !== hc.SdkAvailabilityStatus.SDK_AVAILABLE || !(await hc.initialize())) return 'unavailable';
  return hasSteps(await hc.getGrantedPermissions()) ? 'connected' : 'not-granted';
}

/** Ask for one thing only: reading steps. False when it was declined, or Android no longer shows the question. */
export async function requestSteps(): Promise<boolean> {
  const hc = await lib();
  return !!hc && hasSteps(await hc.requestPermission(STEPS));
}

export async function openHealthSettings(): Promise<void> {
  (await lib())?.openHealthConnectSettings();
}

/** Daily totals for the last `days` days, already de-duplicated across apps by Health Connect. */
export async function readSteps(days: number, now = new Date()): Promise<StepGroup[]> {
  const hc = await lib();
  if (!hc) return [];
  const groups = await hc.aggregateGroupByPeriod({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: fromKey(addDays(dateKey(now), 1 - days)).toISOString(), endTime: now.toISOString() },
    timeRangeSlicer: { period: 'DAYS', length: 1 },
  });
  return groups as StepGroup[];
}
