import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, GlassCard, Row, Screen, Stat, spacing } from '@/ui';
import { shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { exerciseById } from '@/features/fitness/domain/exercises';
import { clock, elapsedSeconds, performanceHistory, summarise } from '@/features/fitness/domain/session';
import type { WorkoutSet } from '@/features/fitness/domain/types';
import { formatWeight, toDisplayWeight, weightUnit } from '@/features/fitness/domain/units';
import { useFitness } from '@/features/fitness/useFitness';

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { workouts, items, sets, unit, loading } = useFitness();
  const w = workouts.find((x) => x.id === id);
  if (loading) return null;
  if (!w?.completed_at) return <Screen back title="Workout not found"><AppText tone="secondary">It may have been removed.</AppText></Screen>;
  const mine = items.filter((i) => i.workout_id === w.id).sort((a, b) => a.order_index - b.order_index);
  const earlier = performanceHistory(workouts.filter((x) => x.completed_at && x.completed_at < w.completed_at!), items, sets);
  const s = summarise(mine, sets, earlier);
  const setsOf = (item: string) => sets.filter((x) => x.workout_exercise_id === item).sort((a, b) => a.set_number - b.set_number);
  const describe = (x: WorkoutSet) => (x.duration_seconds !== null ? `${x.duration_seconds} s` : `${x.reps ?? 0}${x.weight_kg ? ` × ${formatWeight(x.weight_kg, unit)}` : ''}`);
  const trained = mine.filter((i) => setsOf(i.id).length);
  const day = w.planned_for ?? w.completed_at.slice(0, 10);
  return (
    <Screen back eyebrow={`${weekdayName(day)}, ${shortDate(day)}`.toUpperCase()} title={w.title}>
      <GlassCard accent>
        <View style={styles.row}>
          <Stat label="Time" value={clock(elapsedSeconds(w, 0))} />
          <Stat label="Sets" value={String(s.sets)} />
          <Stat label="Lifted" value={s.volumeKg ? Math.round(toDisplayWeight(s.volumeKg, unit)).toLocaleString('en-IN') : null} unit={weightUnit(unit)} />
        </View>
      </GlassCard>
      {s.bests.length ? (
        <GlassCard index={1}>
          <AppText variant="heading">Heavier than ever</AppText>
          <AppText tone="secondary">{s.bests.map((e) => exerciseById.get(e)?.name).join(', ')}</AppText>
        </GlassCard>
      ) : null}
      <GlassCard index={2}>
        <AppText variant="heading">What you did</AppText>
        {trained.map((i, n) => (
          <Row key={i.id} label={exerciseById.get(i.exercise_id)?.name ?? 'Unknown exercise'} detail={setsOf(i.id).map(describe).join(', ')} last={n === trained.length - 1} />
        ))}
      </GlassCard>
      <Button label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/fitness'))} />
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.md } });
