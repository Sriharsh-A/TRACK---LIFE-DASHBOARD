import { useMemo } from 'react';
import { router } from 'expo-router';
import { AppText, Button, Card, Row, Screen } from '@/ui';
import { shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { planContext, weekPlan } from '@/features/fitness/domain/planner';
import { SPLITS, labelOf } from '@/features/fitness/labels';
import { useFitness } from '@/features/fitness/useFitness';

export default function PlanScreen() {
  const { workouts, today, fitness, limitations, training } = useFitness();
  const week = fitness && training ? weekPlan(planContext(fitness, limitations, {}, training)) : null;
  const upcoming = useMemo(
    () => workouts.filter((w) => (w.planned_for ?? '') >= today && w.status !== 'completed').sort((a, b) => a.planned_for!.localeCompare(b.planned_for!)),
    [workouts, today],
  );
  return (
    <Screen back eyebrow="NEXT 7 DAYS" title="Your plan">
      <Card>
        {upcoming.length ? (
          upcoming.map((w, i) => (
            <Row
              key={w.id}
              label={w.title}
              detail={`${w.planned_for === today ? 'Today' : `${weekdayName(w.planned_for!)}, ${shortDate(w.planned_for!)}`}${w.est_minutes ? ` · ${w.est_minutes} min` : ''}`}
              value={w.status === 'skipped' ? 'Skipped' : w.status === 'in_progress' ? 'In progress' : 'View'}
              last={i === upcoming.length - 1}
              onPress={w.status === 'skipped' ? undefined : () => (w.status === 'in_progress' ? router.push('/fit/session') : router.push({ pathname: '/fit/preview', params: { id: w.id } }))}
            />
          ))
        ) : (
          <AppText tone="secondary">Nothing planned. Choose workout days in your training settings.</AppText>
        )}
      </Card>
      {week?.note ? <AppText tone="secondary">{week.note}</AppText> : null}
      <AppText variant="caption" tone="muted">Exercises are chosen when you open a workout, from your latest results, equipment and limitations.</AppText>
      <Button label="Do an extra workout" onPress={() => router.push('/fit/preview')} />
      <Card index={1}>
        <Row label="Training days, length and split" detail={labelOf(SPLITS, fitness?.split)} value="Change" last onPress={() => router.push({ pathname: '/fit/setup', params: { step: 'training' } })} />
      </Card>
    </Screen>
  );
}
