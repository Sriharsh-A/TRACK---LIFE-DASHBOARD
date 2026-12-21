import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Button, GlassCard, IconButton, ProgressBar, ProgressRing, Row, Screen, Stat, colors, spacing, type IconName } from '@/ui';
import { targetProgress } from '@/features/fitness/domain/body';
import { shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { dayTotals } from '@/features/fitness/domain/foods';
import { buildWorkout, planContext } from '@/features/fitness/domain/planner';
import { clock, elapsedSeconds, weekConsistency, type WeekDay } from '@/features/fitness/domain/session';
import { formatWeight, toDisplayWeight, weightUnit } from '@/features/fitness/domain/units';
import { message } from '@/features/fitness/labels';
import { ensurePlan } from '@/features/fitness/repo';
import { useSteps } from '@/features/fitness/stepsStore';
import { useFitness, useFoodLogs, useStepRows, type FitnessData } from '@/features/fitness/useFitness';
import { useSync } from '@/stores/syncStore';

export default function FitnessScreen() {
  const data = useFitness();
  if (data.loading) return <Screen eyebrow="BODY" title="Fitness"><ActivityIndicator color={colors.electric} style={styles.loader} /></Screen>;
  if (data.error) return <Screen eyebrow="BODY" title="Fitness"><GlassCard><AppText tone="danger">{message(data.error)}</AppText></GlassCard></Screen>;
  return data.fitness?.setup_completed_at ? <Dashboard data={data} fitness={data.fitness} /> : <Welcome />;
}

/** Setup starts only once we know there is no saved profile on the server. */
function Welcome() {
  const { hydrated, online, running, lastError, syncNow } = useSync();
  return (
    <Screen eyebrow="BODY" title="Fitness">
      {hydrated ? (
        <GlassCard accent><View style={styles.gap}>
          <AppText variant="title">Build your plan</AppText>
          <AppText tone="secondary">Tell TRACK about your body, goals, equipment and injuries. It then plans safe workouts, works out calorie and protein estimates, and tracks your progress. It takes about three minutes.</AppText>
          <Button label="Set up fitness" onPress={() => router.push('/fit/setup')} />
        </View></GlassCard>
      ) : (
        <GlassCard><View style={styles.gap}>
          <AppText variant="heading">{running ? 'Looking for your saved profile' : online ? 'Your data has not been downloaded yet' : 'Connect to the internet once'}</AppText>
          <AppText tone="secondary">TRACK checks your database for an existing fitness profile before starting a new one. After that, everything here works offline.</AppText>
          {lastError ? <AppText variant="caption" tone="danger">{lastError}</AppText> : null}
          <Button label="Check again" variant="glass" loading={running} disabled={!online} onPress={() => void syncNow()} />
        </View></GlassCard>
      )}
    </Screen>
  );
}

function Dashboard({ data, fitness }: { data: FitnessData; fitness: NonNullable<FitnessData['fitness']> }) {
  const { today, unit, workouts, current, running, history, limitations } = data;
  const steps = useSteps();
  const stepRows = useStepRows();
  const totals = dayTotals(useFoodLogs(), today);
  const [planError, setPlanError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    await ensurePlan().then(() => setPlanError(null), (e) => setPlanError(message(e)));
    await useSteps.getState().refresh();
  }, []);
  useFocusEffect(useCallback(() => void refresh(), [refresh]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const todaySteps = stepRows.find((r) => r.activity_date === today)?.steps ?? null;
  const week = weekConsistency(workouts, today);
  const todays = workouts.filter((w) => w.planned_for === today);
  const next = todays.find((w) => w.status === 'planned') ?? null;
  const doneToday = todays.some((w) => w.status === 'completed');
  const upcoming = workouts.filter((w) => w.status === 'planned' && (w.planned_for ?? '') > today).sort((a, b) => a.planned_for!.localeCompare(b.planned_for!))[0];
  const preview = useMemo(() => (next?.focus ? buildWorkout(next.focus, planContext(fitness, limitations, { mode: next.mode ?? undefined }), history, today) : null), [next, fitness, limitations, history, today]);
  const target = fitness.target_weight_kg;
  const start = fitness.start_weight_kg;
  const recent = useMemo(() => [
    ...workouts.filter((w) => w.status === 'completed' && w.completed_at).map((w) => ({ key: w.id, at: w.planned_for ?? '', label: w.title, detail: `Workout · ${clock(elapsedSeconds(w, 0))}`, open: () => router.push({ pathname: '/fit/summary', params: { id: w.id } }) })),
    ...data.weights.map((p) => ({ key: `w${p.date}`, at: p.date, label: formatWeight(p.kg, unit), detail: 'Weight', open: () => router.push('/fit/weight') })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5), [workouts, data.weights, unit]);

  return (
    <Screen eyebrow={weekdayName(today).toUpperCase()} title="Fitness" refreshing={steps.running} onRefresh={() => void refresh()}>
      {running ? (
        <GlassCard accent><View style={styles.gap}>
          <AppText variant="label" tone="electric">{running.paused_at ? 'PAUSED' : 'IN PROGRESS'}</AppText>
          <AppText variant="heading">{running.title}</AppText>
          <Button label="Continue workout" onPress={() => router.push('/fit/session')} />
        </View></GlassCard>
      ) : null}

      <GlassCard index={0}>
        <View style={styles.hero}>
          <ProgressRing progress={todaySteps === null ? null : todaySteps / fitness.daily_step_target} label={`Steps today, goal ${fitness.daily_step_target}`}>
            <AppText variant="title" tone={todaySteps === null ? 'muted' : 'primary'}>{todaySteps === null ? '–' : todaySteps.toLocaleString('en-IN')}</AppText>
            <AppText variant="caption" tone="secondary">of {fitness.daily_step_target.toLocaleString('en-IN')}</AppText>
          </ProgressRing>
          <View style={styles.heroSide}>
            <Stat label="Weight" value={current ? String(toDisplayWeight(current.kg, unit)) : null} unit={weightUnit(unit)} note={target ? `Target ${formatWeight(target, unit)}` : 'No target set'} />
            {current && target && start ? <ProgressBar progress={targetProgress(start, current.kg, target)} label="Progress to target weight" /> : null}
            {current && target && start ? <AppText variant="caption" tone="muted">{Math.round(targetProgress(start, current.kg, target) * 100)}% from {formatWeight(start, unit)}</AppText> : null}
          </View>
        </View>
        <Row label="Steps" detail={todaySteps === null && steps.status === 'connected' ? 'No steps recorded yet today' : STEP_TEXT[steps.status]} last onPress={() => router.push('/fit/steps')} trailing={<AppText variant="label" tone="electric">{steps.status === 'not-granted' ? 'Connect' : 'Details'}</AppText>} />
      </GlassCard>

      {!running ? (
        <GlassCard index={1} accent={!!next}><View style={styles.gap}>
          <AppText variant="label" tone="electric">TODAY</AppText>
          {next && preview ? (
            <>
              <AppText variant="title">{next.title}</AppText>
              <AppText tone="secondary">{preview.items.length ? `${preview.minutes} min · ${preview.items.map((i) => i.exercise.name).slice(0, 3).join(', ')}${preview.items.length > 3 ? ` and ${preview.items.length - 3} more` : ''}` : 'No safe exercise fits. Open it to change the settings.'}</AppText>
              <Button label="View workout" onPress={() => router.push({ pathname: '/fit/preview', params: { id: next.id } })} />
            </>
          ) : (
            <>
              <AppText variant="title">{doneToday ? 'Workout done' : 'Rest day'}</AppText>
              <AppText tone="secondary">{upcoming ? `Next: ${upcoming.title}, ${weekdayName(upcoming.planned_for!)}` : 'Nothing planned yet.'}</AppText>
            </>
          )}
          {planError ? <AppText variant="caption" tone="danger">{planError}</AppText> : null}
        </View></GlassCard>
      ) : null}

      <GlassCard index={2}>
        <View style={styles.between}>
          <AppText variant="heading">This week</AppText>
          <AppText tone="secondary">{week.planned ? `${week.done} of ${week.planned} workouts` : 'No workouts planned'}</AppText>
        </View>
        <View style={styles.week}>{week.days.map((d, i) => <Day key={d.date} day={d} letter={'MTWTFSS'[i]!} today={d.date === today} />)}</View>
        <Row label="Plan and extra workouts" last onPress={() => router.push('/fit/plan')} trailing={<AppText variant="label" tone="electric">Open</AppText>} />
      </GlassCard>

      <GlassCard index={3}><View style={styles.gap}>
        <AppText variant="heading">Food today</AppText>
        <Macro label="Calories" value={totals.kcal} target={data.calories} unit="kcal" logged={totals.labelShare !== null || totals.kcal > 0} />
        <Macro label="Protein" value={totals.protein} target={data.protein} unit="g" logged={totals.labelShare !== null || totals.protein > 0} />
        <AppText variant="caption" tone="muted">{data.calories === null ? 'Add your weight and height to see a target.' : fitness.calorie_target ? 'Calorie target set by you.' : `Estimate. ${data.estimate?.reason ?? ''}`}</AppText>
      </View></GlassCard>

      <GlassCard index={4}>
        <AppText variant="heading">Quick log</AppText>
        <View style={styles.quick}>
          <Quick icon="weight" label="Weight" to="/fit/weight" />
          <Quick icon="food" label="Food" to="/fit/food" />
          <Quick icon="dumbbell" label="Workout" to="/fit/preview" />
          <Quick icon="person" label="Profile" to="/fit/profile" />
        </View>
      </GlassCard>

      <GlassCard index={5}>
        <View style={styles.between}>
          <AppText variant="heading">Recent activity</AppText>
          <Button label="History" variant="ghost" onPress={() => router.push('/fit/history')} />
        </View>
        {recent.length ? recent.map((r, i) => <Row key={r.key} label={r.label} detail={r.detail} value={shortDate(r.at)} last={i === recent.length - 1} onPress={r.open} />) : <AppText tone="secondary">Finished workouts and weight entries appear here.</AppText>}
      </GlassCard>
    </Screen>
  );
}

const STEP_TEXT: Record<ReturnType<typeof useSteps.getState>['status'], string> = {
  checking: 'Checking Health Connect',
  connected: 'From Health Connect',
  'not-granted': 'TRACK is not allowed to read steps yet',
  unavailable: 'Health Connect is not available on this phone',
  'needs-update': 'Health Connect needs an update',
  'needs-build': 'Install the newest TRACK build to use steps',
};

function Macro({ label, value, target, unit, logged }: { label: string; value: number; target: number | null; unit: string; logged: boolean }) {
  return (
    <View style={styles.macro}>
      <View style={styles.between}>
        <AppText variant="label" tone="secondary">{label}</AppText>
        <AppText variant="bodyStrong">{logged ? value.toLocaleString('en-IN') : '–'}{target ? ` / ${target.toLocaleString('en-IN')}` : ''} {unit}</AppText>
      </View>
      {target ? <ProgressBar progress={value / target} label={label} /> : null}
    </View>
  );
}

const DAY_TEXT: Record<WeekDay['state'], string> = { done: 'done', missed: 'missed', planned: 'planned', rest: 'rest' };
function Day({ day, letter, today }: { day: WeekDay; letter: string; today: boolean }) {
  return (
    <View style={styles.day} accessible accessibilityLabel={`${weekdayName(day.date)}: ${DAY_TEXT[day.state]}`}>
      <View style={[styles.dot, day.state === 'done' && styles.done, day.state === 'planned' && styles.planned, day.state === 'missed' && styles.missed]}>
        <AppText variant="caption" tone={day.state === 'done' ? 'primary' : 'secondary'}>{day.state === 'done' ? '✓' : day.state === 'missed' ? '×' : ''}</AppText>
      </View>
      <AppText variant="caption" tone={today ? 'electric' : 'muted'}>{letter}</AppText>
    </View>
  );
}

function Quick({ icon, label, to }: { icon: IconName; label: string; to: '/fit/weight' | '/fit/food' | '/fit/preview' | '/fit/profile' }) {
  return (
    <View style={styles.day}>
      <IconButton icon={icon} label={label} size={54} onPress={() => router.push(to)} />
      <AppText variant="caption" tone="secondary">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xxxl },
  gap: { gap: spacing.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl, marginBottom: spacing.sm },
  heroSide: { flex: 1, gap: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg, marginBottom: spacing.sm },
  day: { alignItems: 'center', gap: spacing.xs, flex: 1 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(201,212,226,0.05)' },
  done: { backgroundColor: colors.primary },
  planned: { borderWidth: 1.5, borderColor: colors.electric },
  missed: { borderWidth: 1, borderColor: colors.glassHighlight },
  macro: { gap: spacing.sm },
  quick: { flexDirection: 'row', marginTop: spacing.lg },
});
