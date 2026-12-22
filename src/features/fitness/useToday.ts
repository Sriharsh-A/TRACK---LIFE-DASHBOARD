import { useCallback, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { buildWorkout, planContext } from './domain/planner';
import { weekConsistency } from './domain/session';
import { message } from './labels';
import { ensurePlan } from './repo';
import { useSteps } from './stepsStore';
import { useStepRows, type FitnessData } from './useFitness';

/** Keeps the plan and the steps current while a screen that shows them is in front. */
export function useFitnessRefresh(enabled = true) {
  const [planError, setPlanError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    await ensurePlan().then(() => setPlanError(null), (e) => setPlanError(message(e)));
    await useSteps.getState().refresh();
  }, [enabled]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void refresh(); });
      return () => sub.remove();
    }, [refresh]),
  );
  return { refresh, planError };
}

/** Today's session, steps and week, from the rows on this phone. */
export function useToday({ today, fitness, limitations, history, workouts, training }: FitnessData) {
  const steps = useStepRows().find((r) => r.activity_date === today)?.steps ?? null;
  const week = weekConsistency(workouts, today);
  const todays = workouts.filter((w) => w.planned_for === today);
  const next = todays.find((w) => w.status === 'planned') ?? null;
  const doneToday = todays.some((w) => w.status === 'completed');
  const upcoming = workouts.filter((w) => w.status === 'planned' && (w.planned_for ?? '') > today).sort((a, b) => a.planned_for!.localeCompare(b.planned_for!))[0] ?? null;
  const preview = useMemo(
    () => (fitness && next?.focus ? buildWorkout(next.focus, planContext(fitness, limitations, { mode: next.mode ?? undefined }, training), history, today) : null),
    [next, fitness, limitations, history, today, training],
  );
  return { steps, week, next, doneToday, upcoming, preview };
}
