import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { AppText, Button, Card, Gauge, IconButton, NumberStepper, Row, Screen, Section, SetTrack, colors, radius, spacing } from '@/ui';
import { HowToButton, HowToSheet } from '@/features/fitness/components/HowTo';
import { exerciseById, type Exercise } from '@/features/fitness/domain/exercises';
import { planContext, stepWeight, substitutes } from '@/features/fitness/domain/planner';
import { clock, elapsedSeconds, parseTarget, type Performance } from '@/features/fitness/domain/session';
import type { UnitSystem, Workout, WorkoutExercise, WorkoutSet } from '@/features/fitness/domain/types';
import { formatWeight, fromDisplayWeight, parseNumber, toDisplayWeight, weightUnit } from '@/features/fitness/domain/units';
import { message } from '@/features/fitness/labels';
import { conflictsWith, discardWorkout, finishWorkout, logSet, replaceExercise, setPaused, skipExercise, undoSet } from '@/features/fitness/repo';
import { useSessionUi } from '@/features/fitness/sessionUi';
import { useFitness, type FitnessData } from '@/features/fitness/useFitness';
import { useLock } from '@/stores/lockStore';

type SetValues = Pick<WorkoutSet, 'reps' | 'weight_kg' | 'duration_seconds'>;

export default function SessionScreen() {
  const data = useFitness();
  // Closed by the app lock: remember it, so unlocking returns here. Left on purpose: do not.
  useEffect(() => {
    useSessionUi.getState().setOpen(true);
    return () => {
      if (!useLock.getState().locked) useSessionUi.getState().setOpen(false);
    };
  }, []);
  if (data.loading) return null;
  if (!data.running || !data.fitness) {
    return <Screen back title="No workout running"><Button label="Choose a workout" onPress={() => router.replace('/fit/preview')} /></Screen>;
  }
  return <Session data={data} workout={data.running} />;
}

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function Session({ data, workout }: { data: FitnessData; workout: Workout }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const { sets, limitations, fitness, history, unit } = data;
  const [picked, setPicked] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [howTo, setHowTo] = useState<Exercise | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const items = useMemo(
    () => data.items.filter((i) => i.workout_id === workout.id && i.status !== 'replaced').sort((a, b) => a.order_index - b.order_index),
    [data.items, workout.id],
  );
  const setsOf = (id: string) => sets.filter((s) => s.workout_exercise_id === id).sort((a, b) => a.set_number - b.set_number);
  const active = items.find((i) => i.id === picked) ?? items.find((i) => i.status === 'pending') ?? null;
  const exercise = active ? exerciseById.get(active.exercise_id) : undefined;
  const paused = !!workout.paused_at;
  const planned = items.filter((i) => i.status !== 'skipped').reduce((t, i) => t + (i.target_sets ?? 1), 0);
  const logged = items.reduce((t, i) => t + setsOf(i.id).length, 0);

  const attempt = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
      setError(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  const go = (id: string | null) => {
    setPicked(id);
    setSwapping(false);
    useSessionUi.getState().setWatch(null);
  };
  const log = (item: WorkoutExercise, set: SetValues) =>
    attempt(async () => {
      const last = setsOf(item.id).length + 1 >= (item.target_sets ?? 1);
      await logSet(item, set);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      if (last) go(null);
      if (!last || items.some((i) => i.id !== item.id && i.status === 'pending')) useSessionUi.getState().startRest(item.target_rest_seconds ?? 60);
    });
  const end = (task: () => Promise<void>, then: () => void) =>
    void attempt(async () => {
      await task();
      useSessionUi.getState().clear();
      then();
    });
  const discard = () =>
    Alert.alert('Discard this workout?', logged ? `${logged} logged sets will be removed.` : 'Nothing was logged yet.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => end(() => discardWorkout(workout.id), () => router.back()) },
    ]);
  const finish = () => {
    const save = () => end(() => finishWorkout(workout.id), () => router.replace({ pathname: '/fit/summary', params: { id: workout.id } }));
    if (logged === 0) return discard();
    if (!items.some((i) => i.status === 'pending')) return save();
    Alert.alert('Finish now?', 'Exercises you have not started are saved as skipped.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Finish', onPress: save },
    ]);
  };

  return (
    <Screen
      back
      top={
        <View style={styles.gap}>
          <View style={styles.bar}>
            <IconButton icon="back" label="Go back" tone="plain" onPress={() => (router.canGoBack() ? router.back() : router.replace('/fitness'))} style={styles.back} />
            <View style={styles.flex}>
              <Elapsed workout={workout} />
              <AppText variant="caption" tone={paused ? 'warning' : 'secondary'} numberOfLines={1}>{paused ? 'Paused' : workout.title}</AppText>
            </View>
            <AppText variant="number" tone="secondary">{logged} of {planned} sets</AppText>
            <IconButton icon={paused ? 'play' : 'pause'} label={paused ? 'Resume workout' : 'Pause workout'} onPress={() => void attempt(() => setPaused(workout.id, !paused))} />
          </View>
          <SetTrack label="Sets done" groups={items.filter((i) => i.status !== 'skipped').map((i) => ({ key: i.id, total: i.target_sets ?? 1, done: setsOf(i.id).length, active: i.id === active?.id }))} />
        </View>
      }
      overlay={howTo ? <HowToSheet exercise={howTo} onClose={() => setHowTo(null)} /> : null}
    >
      {error ? <AppText tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
      {paused ? (
        <Card raised>
          <View style={styles.gap}>
            <AppText variant="display">Paused</AppText>
            <AppText tone="secondary">The time does not count while you are paused.</AppText>
            <Button size="large" label="Resume" onPress={() => void attempt(() => setPaused(workout.id, false))} />
          </View>
        </Card>
      ) : (
        <RestTimer />
      )}

      {!paused && active && exercise ? (
        <View style={styles.gap}>
            <View style={styles.name}>
              <View style={styles.flex}>
                <AppText variant="display" accessibilityRole="header">{exercise.name}</AppText>
                <AppText tone="secondary" style={styles.muscles}>{sentence(exercise.muscles.join(', '))}</AppText>
              </View>
              <HowToButton exercise={exercise} onPress={() => setHowTo(exercise)} />
            </View>
            {conflictsWith(exercise.id, limitations) ? (
              <AppText tone="warning">This conflicts with a limitation you recorded. Swap it or skip it.</AppText>
            ) : (
              <LogSet
                key={active.id}
                item={active}
                exercise={exercise}
                done={setsOf(active.id)}
                previous={history.get(exercise.id)?.[0] ?? null}
                unit={unit}
                owned={workout.mode === 'gym' ? [] : fitness!.dumbbell_weights_kg}
                busy={busy}
                onLog={(s) => void log(active, s)}
                onUndo={() => void attempt(() => undoSet(active))}
              />
            )}
            <View style={styles.row}>
              <Button label={swapping ? 'Close list' : 'Swap'} variant="secondary" onPress={() => setSwapping(!swapping)} style={styles.flex} />
              <Button
                label="Skip"
                variant="secondary"
                disabled={busy || active.status !== 'pending'}
                style={styles.flex}
                onPress={() => void attempt(async () => {
                  await skipExercise(active);
                  go(null);
                })}
              />
            </View>
            {swapping ? (
              <Substitutes
                data={data}
                exercise={exercise}
                workout={workout}
                exclude={new Set(items.map((i) => i.exercise_id))}
                onPick={(e) => void attempt(async () => {
                  await replaceExercise(active, e, workout.mode ?? 'home');
                  go(null);
                })}
              />
            ) : null}
        </View>
      ) : null}
      {!paused && !active ? (
        <View style={styles.gap}>
          <AppText variant="poster" accessibilityRole="header">All exercises done.</AppText>
          <AppText tone="secondary">Finish to save your workout.</AppText>
        </View>
      ) : null}

      <Section title="Exercises">
        <View>
        {items.map((i, n) => (
          <Row
            key={i.id}
            label={exerciseById.get(i.exercise_id)?.name ?? 'Unknown exercise'}
            detail={`${setsOf(i.id).length} of ${i.target_sets ?? 1} sets`}
            value={i.status === 'done' ? 'Done' : i.status === 'skipped' ? 'Skipped' : i.id === active?.id ? 'Now' : 'Open'}
            last={n === items.length - 1}
            onPress={() => go(i.id)}
          />
        ))}
        </View>
      </Section>
      <Button label="Finish workout" size="large" variant={active ? 'secondary' : 'primary'} onPress={finish} loading={busy} disabled={paused} />
      <Button label="Discard" variant="ghost" onPress={discard} disabled={busy} />
    </Screen>
  );
}

function Elapsed({ workout }: { workout: Workout }) {
  const now = useNow(1000);
  return <AppText variant="title" style={styles.tabular}>{clock(elapsedSeconds(workout, now))}</AppText>;
}

function RestTimer() {
  const { restEndsAt, restTotal, addRest, endRest } = useSessionUi();
  const now = useNow(250);
  const left = restEndsAt ? Math.ceil((restEndsAt - now) / 1000) : null;
  const over = left !== null && left <= 0;
  useEffect(() => {
    if (!over) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    endRest();
  }, [over, endRest]);
  if (left === null || over) return null;
  return (
    // Inverted on purpose: from across the room, white means rest.
    <View style={styles.rest}>
      <View style={styles.restRow}>
        <View style={styles.flex}>
          <AppText variant="label" tone="ink">Rest</AppText>
          <AppText variant="hero" tone="ink" style={styles.restTime}>{clock(left)}</AppText>
        </View>
        <View style={styles.restSide}>
          <Button label="+15 s" variant="secondary" onPress={() => addRest(15)} />
          <Button label="Go" variant="secondary" onPress={endRest} />
        </View>
      </View>
      <Gauge progress={left / Math.max(1, restTotal)} label="Rest time left" height={20} color={colors.ink} track="#C9C9C9" />
    </View>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const describeSet = (s: Performance['sets'][number], unit: UnitSystem) =>
  s.seconds !== null ? `${s.seconds} s` : `${s.reps ?? 0}${s.weight ? ` × ${formatWeight(s.weight, unit)}` : ''}`;

interface LogSetProps {
  item: WorkoutExercise;
  exercise: Exercise;
  done: WorkoutSet[];
  previous: Performance | null;
  unit: UnitSystem;
  owned: number[];
  busy: boolean;
  onLog: (s: SetValues) => void;
  onUndo: () => void;
}
function LogSet({ item, exercise, done, previous, unit, owned, busy, onLog, onUndo }: LogSetProps) {
  const target = parseTarget(item.target_reps);
  const lastDone = done[done.length - 1];
  const startKg = lastDone?.weight_kg ?? item.target_weight_kg ?? previous?.sets[0]?.weight ?? null;
  const [weight, setWeight] = useState(startKg ? String(toDisplayWeight(startKg, unit)) : '');
  const [amount, setAmount] = useState(String((exercise.timed ? lastDone?.duration_seconds : lastDone?.reps) ?? target?.low ?? ''));
  const watch = useSessionUi((s) => s.watchStartedAt);
  const now = useNow(250);
  const n = parseNumber(amount);
  const kg = exercise.loaded && weight.trim() ? parseNumber(weight) : null;
  // Without the weight, the next workout could not build on this one.
  const badWeight = exercise.loaded && (kg === null || kg <= 0 || fromDisplayWeight(kg, unit) > 1000);
  const valid = n !== null && Number.isInteger(n) && n > 0 && n <= (exercise.timed ? 3600 : 500) && !badWeight;
  const useOwned = exercise.needs.includes('dumbbells') && owned.length > 0;
  const move = (from: number, d: 1 | -1) => {
    const next = stepWeight(fromDisplayWeight(from, unit), exercise, owned, d);
    return next === null ? null : toDisplayWeight(next, unit);
  };

  return (
    <View style={styles.gap}>
      <View style={styles.goal}>
        <AppText variant="heading">
          Set {done.length + 1} of {Math.max(item.target_sets ?? 1, done.length + 1)}
          {target ? `, ${target.low} to ${target.high} ${target.timed ? 'seconds' : 'reps'}` : ''}
          {exercise.perSide ? ', each side' : ''}
        </AppText>
        {previous || !item.note ? <AppText tone="secondary">{previous ? `Last time: ${previous.sets.map((s) => describeSet(s, unit)).join(', ')}` : 'First time doing this one.'}</AppText> : null}
        {item.note ? <AppText tone="secondary">{item.note}</AppText> : null}
      </View>
      <View style={styles.inputs}>
        {exercise.loaded ? <NumberStepper large label="Weight" unit={weightUnit(unit)} text={weight} onText={setWeight} step={unit === 'metric' ? 1 : 2.5} max={2200} move={useOwned ? move : undefined} /> : null}
        {exercise.loaded ? <View style={styles.divider} /> : null}
        <NumberStepper large label={exercise.timed ? 'Seconds' : 'Reps'} text={amount} onText={setAmount} step={exercise.timed ? 5 : 1} min={1} max={exercise.timed ? 3600 : 500} />
      </View>
      {exercise.timed ? (
        <Button
          variant="secondary"
          label={watch ? `Stop at ${clock((now - watch) / 1000)}` : 'Start stopwatch'}
          onPress={() => {
            if (watch) setAmount(String(Math.max(1, Math.round((Date.now() - watch) / 1000))));
            useSessionUi.getState().setWatch(watch ? null : Date.now());
          }}
        />
      ) : null}
      {badWeight ? <AppText variant="caption" tone="secondary">Enter the weight you used to log this set.</AppText> : null}
      <Button
        label="Log set"
        size="large"
        loading={busy}
        disabled={!valid || !!watch}
        onPress={() => onLog({ reps: exercise.timed ? null : n, duration_seconds: exercise.timed ? n : null, weight_kg: kg === null ? null : fromDisplayWeight(kg, unit) })}
      />
      {done.length ? (
        <View style={styles.between}>
          <View style={styles.flex}>
            <AppText variant="label" tone="secondary">Logged</AppText>
            <AppText variant="number">{done.map((s) => describeSet({ reps: s.reps, weight: s.weight_kg, seconds: s.duration_seconds }, unit)).join(', ')}</AppText>
          </View>
          <IconButton icon="undo" label="Remove last set" onPress={onUndo} disabled={busy} />
        </View>
      ) : null}
    </View>
  );
}

function Substitutes({ data, exercise, workout, exclude, onPick }: { data: FitnessData; exercise: Exercise; workout: Workout; exclude: Set<string>; onPick: (e: Exercise) => void }) {
  const options = substitutes(exercise, planContext(data.fitness!, data.limitations, { mode: workout.mode ?? undefined }), exclude);
  if (!options.length) return <AppText tone="secondary">No other exercise fits your equipment and limitations. You can skip this one.</AppText>;
  return (
    <View>
      {options.map((e, i) => <Row key={e.id} label={e.name} detail={e.muscles.join(', ')} value="Use" last={i === options.length - 1} onPress={() => onPick(e)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  back: { marginLeft: -spacing.md, marginRight: -spacing.sm },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  muscles: { marginTop: spacing.xs },
  goal: { gap: spacing.xs, marginTop: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  tabular: { fontVariant: ['tabular-nums'] },
  inputs: { flexDirection: 'row', gap: spacing.lg, paddingBottom: spacing.sm },
  divider: { width: 1, backgroundColor: colors.line },
  rest: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.textPrimary },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  restTime: { fontSize: 80, lineHeight: 84, letterSpacing: -3.5 },
  restSide: { width: 104, gap: spacing.sm },
});
