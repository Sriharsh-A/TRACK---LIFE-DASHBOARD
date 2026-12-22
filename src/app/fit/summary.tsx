import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Row, Screen, Stat, spacing } from '@/ui';
import { shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { exerciseById } from '@/features/fitness/domain/exercises';
import { clock, elapsedSeconds, performanceHistory, summarise } from '@/features/fitness/domain/session';
import type { WorkoutSet } from '@/features/fitness/domain/types';
import { formatLoad, toDisplayWeight, weightUnit } from '@/features/fitness/domain/units';
import { useFitness } from '@/features/fitness/useFitness';

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { workouts, items, sets, unit, loading, fitness } = useFitness();
  const w = workouts.find((x) => x.id === id);
  if (loading) return null;
  if (!w?.completed_at) return <Screen back title="Workout not found"><AppText tone="secondary">It may have been removed.</AppText></Screen>;
  const mine = items.filter((i) => i.workout_id === w.id).sort((a, b) => a.order_index - b.order_index);
  const earlier = performanceHistory(workouts.filter((x) => x.completed_at && x.completed_at < w.completed_at!), items, sets, fitness?.dumbbell_basis);
  const s = summarise(mine, sets, earlier, fitness?.dumbbell_basis);
  const minutes = Math.round(elapsedSeconds(w, 0) / 60);
  const setsOf = (item: string) => sets.filter((x) => x.workout_exercise_id === item).sort((a, b) => a.set_number - b.set_number);
  const describe = (x: WorkoutSet, cardio: boolean) =>
    x.duration_seconds !== null ? (cardio ? `${Math.round(x.duration_seconds / 60)} min` : `${x.duration_seconds} s`) : `${x.reps ?? 0}${x.weight_kg ? ` × ${formatLoad(x.weight_kg, unit)}` : ''}`;
  const trained = mine.filter((i) => setsOf(i.id).length);
  const day = w.planned_for ?? w.completed_at.slice(0, 10);
  return (
    <Screen back eyebrow={`${weekdayName(day)}, ${shortDate(day)}`.toUpperCase()} title={w.title}>
      <Card raised>
        <View style={styles.row}>
          <Stat label="Time" value={clock(elapsedSeconds(w, 0))} note={w.plan_breakdown && w.est_minutes ? `Planned ${w.est_minutes} min` : undefined} />
          <Stat label="Sets" value={String(s.sets)} />
          <Stat label="Lifted" value={s.volumeKg ? Math.round(toDisplayWeight(s.volumeKg, unit)).toLocaleString('en-IN') : null} unit={weightUnit(unit)} />
        </View>
        {w.plan_breakdown && w.est_minutes && Math.abs(minutes - w.est_minutes) > w.est_minutes * 0.1 ? (
          <AppText variant="caption" tone="secondary" style={styles.top}>{minutes > w.est_minutes ? 'You needed longer than planned.' : 'You were faster than planned.'} After three complete workouts, TRACK fits its estimates to your pace.</AppText>
        ) : null}
      </Card>
      {s.bests.length ? (
        <Card index={1}>
          <AppText variant="heading">Heavier than ever</AppText>
          <AppText tone="secondary">{s.bests.map((e) => exerciseById.get(e)?.name).join(', ')}</AppText>
        </Card>
      ) : null}
      <Card index={2}>
        <AppText variant="heading">What you did</AppText>
        {trained.map((i, n) => (
          <Row key={i.id} label={exerciseById.get(i.exercise_id)?.name ?? 'Unknown exercise'} detail={setsOf(i.id).map((x) => describe(x, exerciseById.get(i.exercise_id)?.pattern === 'cardio')).join(', ')} last={n === trained.length - 1} />
        ))}
      </Card>
      <Button label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/fitness'))} />
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.md }, top: { marginTop: spacing.md } });
