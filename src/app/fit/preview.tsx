import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Choice, Card, Row, Screen, Section, Stat, spacing } from '@/ui';
import { ExerciseRow } from '@/features/fitness/components/ExerciseRow';
import { HowToSheet } from '@/features/fitness/components/HowTo';
import { DURATIONS, wholeMinutes } from '@/features/fitness/domain/duration';
import { buildWorkout, COOL_DOWN, FOCUS_LABEL, planContext, WARM_UP, type PlannedWorkout } from '@/features/fitness/domain/planner';
import type { Focus, TrainingMode } from '@/features/fitness/domain/types';
import { formatLoad } from '@/features/fitness/domain/units';
import { FEELING, MODES, message, targetText } from '@/features/fitness/labels';
import { skipWorkout, startWorkout } from '@/features/fitness/repo';
import { useFitness } from '@/features/fitness/useFitness';

const FOCI = Object.entries(FOCUS_LABEL) as [Focus, string][];

/** A planned workout (?id=…), or an extra one you put together yourself. */
export default function PreviewScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { fitness, limitations, workouts, history, today, unit, running, training } = useFitness();
  const planned = workouts.find((w) => w.id === id) ?? null;
  const [focusChoice, setFocus] = useState<Focus | null>(null);
  const [modeChoice, setMode] = useState<TrainingMode | null>(null);
  const [minutesChoice, setMinutes] = useState<number | null>(null);
  const [feeling, setFeeling] = useState<'good' | 'tired'>('good');
  const [howTo, setHowTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const focus = focusChoice ?? planned?.focus ?? 'full_a';
  const tired = feeling === 'tired';
  const mode = modeChoice ?? planned?.mode ?? fitness?.training_mode ?? 'bodyweight';
  const minutes = minutesChoice ?? fitness?.preferred_minutes ?? 30;
  const plan = useMemo(
    () => (fitness ? buildWorkout(focus, planContext(fitness, limitations, { mode, minutes, tired }, training), history, today) : null),
    [fitness, limitations, focus, mode, minutes, tired, training, history, today],
  );
  if (!fitness?.setup_completed_at || !plan) {
    return <Screen back title="Workout"><AppText tone="secondary">Finish the setup on the Fitness tab first.</AppText></Screen>;
  }

  const lengths = [...new Set([...DURATIONS, fitness.preferred_minutes ?? 30])].sort((a, b) => a - b).map((m) => [m, `${m} min`] as const);
  const start = async () => {
    setBusy(true);
    try {
      await startWorkout({ workoutId: planned?.id, focus, mode, minutes, tired });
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
  const asked = !!fitness.health_flags;
  const askHealth = () => router.push({ pathname: '/fit/setup', params: { step: 'health' } });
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
            label={running ? 'Continue current workout' : !asked ? 'Answer the health check' : later ? 'Do it today' : 'Start workout'}
            loading={busy}
            disabled={!running && asked && !plan.items.length}
            onPress={() => (running ? router.replace('/fit/session') : !asked ? askHealth() : void start())}
          />
        </>
      }
    >
      {!planned ? <Card><Choice label="Focus" options={FOCI} value={focus} onChange={setFocus} /></Card> : null}
      <Card index={1}>
        <View style={styles.gap}>
          <Choice label="Workout type" options={MODES} value={mode} onChange={setMode} />
          <Choice label="Length" options={lengths} value={minutes} onChange={setMinutes} />
          <Choice label="How do you feel today?" options={FEELING} value={feeling} onChange={setFeeling} />
        </View>
      </Card>
      {!asked && !running ? <AppText tone="warning">Seven short health questions come first. They decide whether hard training is suitable for you now.</AppText> : null}
      {plan.reason ? (
        <Card raised>
          <View style={styles.gap}>
            <AppText variant="heading">{plan.items.length ? `${plan.minutes} min instead of ${plan.requested}` : 'No workout right now'}</AppText>
            <AppText tone="secondary">{plan.reason}</AppText>
            {plan.alternatives.map((a) => (
              <Button
                key={a.label}
                label={a.label}
                variant="secondary"
                onPress={() => {
                  setFocus(a.focus);
                  setMinutes(a.minutes);
                }}
              />
            ))}
          </View>
        </Card>
      ) : null}
      {plan.items.length ? <Time plan={plan} /> : null}
      {plan.notes.map((n) => <AppText key={n} tone="secondary">{n}</AppText>)}
      <Card index={2}>
        <AppText variant="heading">{plan.items.length ? 'Exercises' : 'Nothing to show'}</AppText>
        {plan.items.length || plan.reason ? null : <AppText tone="secondary">Your limitations leave nothing suitable for this focus and equipment. Try another type.</AppText>}
        {plan.items.map((i, n) => (
          <ExerciseRow
            key={i.exercise.id}
            exercise={i.exercise}
            onHowTo={() => setHowTo(i.exercise.id)}
            last={n === plan.items.length - 1}
            detail={[targetText(i.exercise, i.sets, i.reps), i.weight ? `${formatLoad(i.weight, unit)}${i.exercise.hands === 2 ? ' each' : ''}` : '', i.pair != null ? `Pair ${i.pair + 1}` : ''].filter(Boolean).join(' · ')}
          />
        ))}
      </Card>
      {limitations.length ? <AppText variant="caption" tone="muted">Exercises that load your recorded limitations are left out, so some muscle groups may be missing.</AppText> : null}
      <AppText variant="caption" tone="muted">Stop if you feel chest pain, dizziness or sharp pain. TRACK gives general guidance; it is not a doctor or a trainer.</AppText>
      {planned?.status === 'planned' ? <Button label="Skip this workout" variant="ghost" onPress={skip} /> : null}
    </Screen>
  );
}

/** Where the minutes go. Strength and cardio are always shown apart. */
function Time({ plan }: { plan: PlannedWorkout }) {
  const b = plan.breakdown;
  const [warm = 0, work = 0, rest = 0, gear = 0, cardio = 0, cool = 0] = wholeMinutes([b.warm, b.work, b.rest, b.setup + b.change, b.cardio, b.cool]);
  const strength = work + rest + gear;
  return (
    <Section title={`About ${plan.minutes} min`} note={plan.inRange ? `${Math.round(plan.range[0])} to ${Math.round(plan.range[1])} is on target` : undefined}>
      <View style={styles.stats}>
        <Stat label="Strength" value={String(strength)} unit="min" />
        <Stat label="Cardio" value={String(cardio)} unit="min" />
      </View>
      <View>
        {warm ? <Row label="Warm-up" detail={WARM_UP} value={`${warm} min`} /> : null}
        {strength ? <Row label="Strength" detail={`${work} min lifting, ${rest} min rest, ${gear} min for equipment and changing exercises`} value={`${strength} min`} last={!cardio && !cool} /> : null}
        {cardio ? <Row label="Cardio" detail="Easy to moderate: you can talk, but not sing" value={`${cardio} min`} last={!cool} /> : null}
        {cool ? <Row label="Cool-down" detail={COOL_DOWN} value={`${cool} min`} last /> : null}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.lg }, stats: { flexDirection: 'row', gap: spacing.md } });
