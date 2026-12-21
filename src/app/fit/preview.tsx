import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Choice, GlassCard, Screen, spacing } from '@/ui';
import { ExerciseRow } from '@/features/fitness/components/ExerciseRow';
import { HowToSheet } from '@/features/fitness/components/HowTo';
import { buildWorkout, FOCUS_LABEL, planContext } from '@/features/fitness/domain/planner';
import type { Focus, TrainingMode } from '@/features/fitness/domain/types';
import { formatWeight } from '@/features/fitness/domain/units';
import { MODES, message } from '@/features/fitness/labels';
import { skipWorkout, startWorkout } from '@/features/fitness/repo';
import { useFitness } from '@/features/fitness/useFitness';

const FOCI = Object.entries(FOCUS_LABEL) as [Focus, string][];

/** A planned workout (?id=…), or an extra one you put together yourself. */
export default function PreviewScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { fitness, limitations, workouts, history, today, unit, running } = useFitness();
  const planned = workouts.find((w) => w.id === id) ?? null;
  const [focusChoice, setFocus] = useState<Focus>('full_a');
  const [modeChoice, setMode] = useState<TrainingMode | null>(null);
  const [minutesChoice, setMinutes] = useState<number | null>(null);
  const [howTo, setHowTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const focus = planned?.focus ?? focusChoice;
  const mode = modeChoice ?? planned?.mode ?? fitness?.training_mode ?? 'bodyweight';
  const minutes = minutesChoice ?? fitness?.preferred_minutes ?? 30;
  const plan = useMemo(
    () => (fitness ? buildWorkout(focus, planContext(fitness, limitations, { mode, minutes }), history, today) : null),
    [fitness, limitations, focus, mode, minutes, history, today],
  );
  if (!fitness?.setup_completed_at || !plan) {
    return <Screen back title="Workout"><AppText tone="secondary">Finish the setup on the Fitness tab first.</AppText></Screen>;
  }

  const lengths = [...new Set([15, 20, 30, 45, 60, fitness.preferred_minutes ?? 30])].sort((a, b) => a - b).map((m) => [m, `${m} min`] as const);
  const start = async () => {
    setBusy(true);
    try {
      await startWorkout({ workoutId: planned?.id, focus, mode, minutes });
      router.replace('/fit/session');
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  const skip = () =>
    Alert.alert('Skip this workout?', 'It stays in your week as skipped. Your plan continues with the next one.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Skip', onPress: () => void skipWorkout(planned!.id).then(() => router.back(), (e) => setError(message(e))) },
    ]);
  const shown = plan.items.find((i) => i.exercise.id === howTo);
  const later = !!planned && planned.planned_for !== today;

  return (
    <Screen
      back
      eyebrow={planned ? 'PLANNED WORKOUT' : 'EXTRA WORKOUT'}
      title={plan.title}
      overlay={shown ? <HowToSheet exercise={shown.exercise} note={shown.note} onClose={() => setHowTo(null)} /> : null}
      footer={
        <>
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button
            label={running ? 'Continue current workout' : later ? 'Do it today' : 'Start workout'}
            loading={busy}
            disabled={!running && !plan.items.length}
            onPress={() => (running ? router.replace('/fit/session') : void start())}
          />
        </>
      }
    >
      {!planned ? <GlassCard><Choice label="Focus" options={FOCI} value={focusChoice} onChange={setFocus} /></GlassCard> : null}
      <GlassCard index={1}>
        <View style={styles.gap}>
          <Choice label="Workout type" options={MODES} value={mode} onChange={setMode} />
          <Choice label="Length" options={lengths} value={minutes} onChange={setMinutes} />
        </View>
      </GlassCard>
      <GlassCard index={2}>
        <AppText variant="heading">{plan.items.length ? `About ${plan.minutes} min` : 'No safe exercise found'}</AppText>
        {plan.items.length ? null : <AppText tone="secondary">Your limitations leave nothing suitable for this focus and equipment. Try another type.</AppText>}
        {plan.items.map((i, n) => (
          <ExerciseRow
            key={i.exercise.id}
            exercise={i.exercise}
            onHowTo={() => setHowTo(i.exercise.id)}
            last={n === plan.items.length - 1}
            detail={`${i.sets} × ${i.reps.replace('-', ' to ')}${i.exercise.timed ? '' : ' reps'}${i.exercise.perSide ? ' each side' : ''}${i.weight ? ` · ${formatWeight(i.weight, unit)}` : ''}`}
          />
        ))}
      </GlassCard>
      {limitations.length ? <AppText variant="caption" tone="muted">Exercises that load your recorded limitations are left out, so some muscle groups may be missing.</AppText> : null}
      {focus !== 'recovery' ? <AppText variant="caption" tone="muted">Includes {minutes >= 20 ? 5 : 2} minutes to warm up: easy movement, then a light first set.</AppText> : null}
      {planned?.status === 'planned' ? <Button label="Skip this workout" variant="ghost" onPress={skip} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.lg } });
