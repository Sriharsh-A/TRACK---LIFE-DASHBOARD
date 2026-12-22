import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, Gauge, Icon, ProgressBar, Row, Screen, Section, Sparkline, colors, radius, spacing, type IconName } from '@/ui';
import { targetProgress } from '@/features/fitness/domain/body';
import { shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { dayTotals } from '@/features/fitness/domain/foods';
import type { PlannedExercise } from '@/features/fitness/domain/planner';
import { clock, elapsedSeconds, type WeekDay } from '@/features/fitness/domain/session';
import { formatWeight, toDisplayWeight, weightUnit } from '@/features/fitness/domain/units';
import { message, targetText } from '@/features/fitness/labels';
import { useSteps } from '@/features/fitness/stepsStore';
import { useFitness, useFoodLogs, type FitnessData } from '@/features/fitness/useFitness';
import { useFitnessRefresh, useToday } from '@/features/fitness/useToday';
import { useSync } from '@/stores/syncStore';

export default function FitnessScreen() {
  const data = useFitness();
  if (data.loading) return <Screen title="Fitness"><ActivityIndicator color={colors.textPrimary} style={styles.loader} /></Screen>;
  if (data.error) return <Screen title="Fitness"><Card><AppText tone="danger">{message(data.error)}</AppText></Card></Screen>;
  return data.fitness?.setup_completed_at ? <Dashboard data={data} fitness={data.fitness} /> : <Welcome />;
}

/** Setup starts only once we know there is no saved profile on the server. */
function Welcome() {
  const { hydrated, online, running, lastError, syncNow } = useSync();
  return (
    <Screen title="Fitness">
      {hydrated ? (
        <Card raised><View style={styles.gap}>
          <AppText variant="title">Build your plan</AppText>
          <AppText tone="secondary">Tell TRACK about your body, goals, equipment and injuries. It then plans safe workouts, works out calorie and protein estimates, and tracks your progress. It takes about three minutes.</AppText>
          <Button label="Set up fitness" onPress={() => router.push('/fit/setup')} />
        </View></Card>
      ) : (
        <Card><View style={styles.gap}>
          <AppText variant="heading">{running ? 'Looking for your saved profile' : online ? 'Your data has not been downloaded yet' : 'Connect to the internet once'}</AppText>
          <AppText tone="secondary">TRACK checks your database for an existing fitness profile before starting a new one. After that, everything here works offline.</AppText>
          {lastError ? <AppText variant="caption" tone="danger">{lastError}</AppText> : null}
          <Button label="Check again" variant="secondary" loading={running} disabled={!online} onPress={() => void syncNow()} />
        </View></Card>
      )}
    </Screen>
  );
}

function Dashboard({ data, fitness }: { data: FitnessData; fitness: NonNullable<FitnessData['fitness']> }) {
  const { today, unit, workouts, current, running } = data;
  const steps = useSteps();
  const totals = dayTotals(useFoodLogs(), today);
  const { refresh, planError } = useFitnessRefresh();
  const { steps: todaySteps, week, next, doneToday, upcoming, preview } = useToday(data);
  const target = fitness.target_weight_kg;
  const start = fitness.start_weight_kg;
  const logged = totals.labelShare !== null || totals.kcal > 0 || totals.protein > 0;
  const recent = useMemo(() => [
    ...workouts.filter((w) => w.status === 'completed' && w.completed_at).map((w) => ({ key: w.id, at: w.planned_for ?? '', label: w.title, detail: `Workout, ${clock(elapsedSeconds(w, 0))}`, open: () => router.push({ pathname: '/fit/summary', params: { id: w.id } }) })),
    ...data.weights.map((p) => ({ key: `w${p.date}`, at: p.date, label: formatWeight(p.kg, unit), detail: 'Weight', open: () => router.push('/fit/weight') })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5), [workouts, data.weights, unit]);

  return (
    <Screen quiet title="Fitness" refreshing={steps.running} onRefresh={() => void refresh()}>
      <StepsHero steps={todaySteps} goal={fitness.daily_step_target} status={steps.status} />

      {fitness.health_flags && fitness.ability && Object.keys(fitness.ability).length ? null : (
        <Section title={fitness.health_flags ? 'Find your starting point' : 'Health check first'} hint="Opens the questions" onPress={() => router.push({ pathname: '/fit/setup', params: { step: fitness.health_flags ? 'ability' : 'health' } })}>
          <AppText tone="secondary">{fitness.health_flags ? 'Seven quick answers pick the right version of each exercise.' : 'Seven short questions before your next workout. Your history stays as it is.'}</AppText>
        </Section>
      )}

      <Card raised={!!running}>
        {running ? (
          <View style={styles.gap}>
            <AppText variant="label" tone={running.paused_at ? 'warning' : 'accent'}>{running.paused_at ? 'Paused' : 'In progress'}</AppText>
            <AppText variant="display">{running.title}</AppText>
            <Button size="large" label="Continue workout" onPress={() => router.push('/fit/session')} />
          </View>
        ) : next && preview ? (
          <View style={styles.gap}>
            <View style={styles.between}>
              <AppText variant="label" tone="secondary">Today</AppText>
              {preview.items.length ? <AppText variant="number" tone="secondary">{preview.minutes} min</AppText> : null}
            </View>
            <AppText variant="display">{next.title}</AppText>
            {preview.items.length ? <Lineup items={preview.items} /> : <AppText tone="secondary">{preview.reason ?? 'No safe exercise fits. Open it to change the settings.'}</AppText>}
            <Button size="large" label="View workout" onPress={() => router.push({ pathname: '/fit/preview', params: { id: next.id } })} />
          </View>
        ) : (
          <View style={styles.gap}>
            <AppText variant="label" tone="secondary">Today</AppText>
            <AppText variant="display">{doneToday ? 'Workout done' : 'Rest day'}</AppText>
            <AppText tone="secondary">{upcoming ? `Next: ${upcoming.title}, ${weekdayName(upcoming.planned_for!)}` : 'Nothing planned yet.'}</AppText>
          </View>
        )}
        {planError ? <AppText variant="caption" tone="danger" style={styles.error}>{planError}</AppText> : null}
      </Card>

      <Section title="This week" note={week.planned ? `${week.done} of ${week.planned} workouts` : 'No workouts planned'} hint="Opens the plan and extra workouts" onPress={() => router.push('/fit/plan')}>
        <View style={styles.week}>{week.days.map((d, i) => <Day key={d.date} day={d} letter={'MTWTFSS'[i]!} today={d.date === today} />)}</View>
      </Section>

      <Section title="Weight" note={target ? `Target ${formatWeight(target, unit)}` : 'No target set'} hint="Opens weight and measurements" onPress={() => router.push('/fit/weight')}>
        <View style={styles.split}>
          <View style={styles.flex}>
            <Metric value={current ? String(toDisplayWeight(current.kg, unit)) : null} unit={weightUnit(unit)} />
            <AppText variant="caption" tone="secondary">{!current ? 'Nothing logged yet' : target && start ? `${Math.round(targetProgress(start, current.kg, target) * 100)}% of the way there` : `Logged ${shortDate(current.date)}`}</AppText>
          </View>
          {data.weights.length > 1 ? <View style={styles.flex}><Sparkline values={data.weights.slice(-30).map((p) => p.kg)} summary={`Weight from ${formatWeight(data.weights.slice(-30)[0]!.kg, unit)} to ${formatWeight(current!.kg, unit)}`} /></View> : null}
        </View>
      </Section>

      <Section title="Food today" hint="Opens the food log" onPress={() => router.push('/fit/food')}>
        <View style={styles.split}>
          <Macro label="Calories" value={totals.kcal} target={data.calories} unit="kcal" logged={logged} />
          <Macro label="Protein" value={totals.protein} target={data.protein} unit="g" logged={logged} />
        </View>
        <AppText variant="caption" tone="secondary">{data.calories === null ? 'Add your weight and height to see a target.' : fitness.calorie_target ? 'Calorie target set by you.' : estimateNote(data.estimate?.reason ?? '')}</AppText>
      </Section>

      <View style={styles.log}>
        <Quick icon="weight" label="Weight" to="/fit/weight" />
        <Quick icon="food" label="Food" to="/fit/food" />
        <Quick icon="dumbbell" label="Workout" to="/fit/preview" />
        <Quick icon="person" label="Profile" to="/fit/profile" />
      </View>

      <Section title="Recent" note="History" onPress={() => router.push('/fit/history')}>
        {recent.length ? <View>{recent.map((r, i) => <Row key={r.key} label={r.label} detail={r.detail} value={shortDate(r.at)} last={i === recent.length - 1} onPress={r.open} />)}</View> : <AppText tone="secondary">Finished workouts and weight entries appear here.</AppText>}
      </Section>
    </Screen>
  );
}

/** The number this screen is about. */
function StepsHero({ steps, goal, status }: { steps: number | null; goal: number; status: StepStatus }) {
  const connect = status === 'not-granted';
  return (
    <View style={styles.hero}>
      <Pressable onPress={() => router.push('/fit/steps')} accessibilityRole="button" accessibilityLabel={steps === null ? `Steps today: no data. ${STEP_TEXT[status]}` : `Steps today: ${steps} of ${goal}`} style={({ pressed }) => [styles.heroBody, pressed && styles.pressed]}>
        <AppText variant="label" tone="secondary">Steps today</AppText>
        <AppText variant="hero" tone={steps === null ? 'muted' : 'primary'} numberOfLines={1} adjustsFontSizeToFit>{steps === null ? '–' : steps.toLocaleString('en-IN')}</AppText>
        <Gauge progress={steps === null ? null : steps / goal} label={`Steps today, goal ${goal}`} height={44} />
        <View style={styles.between}>
          <AppText variant="number" tone="secondary">{steps === null ? (status === 'connected' ? 'No steps recorded yet today' : STEP_TEXT[status]) : `of ${goal.toLocaleString('en-IN')}`}</AppText>
          {steps === null ? null : <AppText variant="number">{Math.round((steps / goal) * 100)}%</AppText>}
        </View>
      </Pressable>
      {connect ? <Button label="Connect steps" variant="secondary" onPress={() => router.push('/fit/steps')} /> : null}
    </View>
  );
}

/** The first exercises in order, with what each one asks for. */
function Lineup({ items }: { items: PlannedExercise[] }) {
  return (
    <View>
      {items.slice(0, 4).map((i, n) => (
        <View key={i.exercise.id} style={[styles.exercise, n > 0 && styles.rule]}>
          <AppText style={styles.flex} numberOfLines={1}>{i.exercise.name}</AppText>
          <AppText variant="number" tone="secondary">{i.exercise.pattern === 'cardio' ? targetText(i.exercise, i.sets, i.reps) : `${i.sets} × ${i.reps}`}</AppText>
        </View>
      ))}
      {items.length > 4 ? <View style={[styles.exercise, styles.rule]}><AppText tone="secondary">and {items.length - 4} more</AppText></View> : null}
    </View>
  );
}

const estimateNote = (reason: string) => (reason.startsWith('Estimated') ? reason : `Estimate. ${reason}`.trim());

function Metric({ value, unit }: { value: string | null; unit?: string }) {
  return (
    <View style={styles.metric}>
      <AppText variant="metric" tone={value === null ? 'muted' : 'primary'} numberOfLines={1} adjustsFontSizeToFit style={styles.shrink}>{value ?? '–'}</AppText>
      {value === null || !unit ? null : <AppText variant="number" tone="secondary" style={styles.unit}>{unit}</AppText>}
    </View>
  );
}

type StepStatus = ReturnType<typeof useSteps.getState>['status'];
const STEP_TEXT: Record<StepStatus, string> = {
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
      <AppText variant="label" tone="secondary">{label}</AppText>
      <Metric value={logged ? value.toLocaleString('en-IN') : null} />
      {target ? <ProgressBar progress={logged ? value / target : 0} label={`${label}, target ${target} ${unit}`} /> : null}
      <AppText variant="caption" tone="secondary">{target ? `of ${target.toLocaleString('en-IN')} ${unit}` : unit}</AppText>
    </View>
  );
}

const DAY_TEXT: Record<WeekDay['state'], string> = { done: 'done', missed: 'missed', planned: 'planned', rest: 'rest' };
/** Each state has its own shape as well as its own shade: filled, crossed, outlined, or a short line. */
function Day({ day, letter, today }: { day: WeekDay; letter: string; today: boolean }) {
  return (
    <View style={styles.day} accessible accessibilityLabel={`${weekdayName(day.date)}${today ? ', today' : ''}: ${DAY_TEXT[day.state]}`}>
      <View style={[styles.block, styles[day.state]]}>
        {day.state === 'done' ? <Icon name="check" size={20} color={colors.ink} strokeWidth={2.5} /> : day.state === 'missed' ? <Icon name="close" size={16} color={colors.textSecondary} /> : null}
      </View>
      <AppText variant={today ? 'bodyStrong' : 'body'} tone={today ? 'primary' : 'secondary'}>{letter}</AppText>
    </View>
  );
}

function Quick({ icon, label, to }: { icon: IconName; label: string; to: '/fit/weight' | '/fit/food' | '/fit/preview' | '/fit/profile' }) {
  return (
    <Pressable onPress={() => router.push(to)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.cell, pressed && styles.cellPressed]}>
      <Icon name={icon} size={24} color={colors.textPrimary} />
      <AppText variant="label">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xxxl },
  flex: { flex: 1 },
  gap: { gap: spacing.md },
  pressed: { opacity: 0.6 },
  error: { marginTop: spacing.md },
  hero: { gap: spacing.lg, marginBottom: spacing.sm },
  heroBody: { gap: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  exercise: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rule: { borderTopWidth: 1, borderTopColor: colors.line },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: spacing.sm },
  block: { alignSelf: 'stretch', height: 56, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: colors.accent },
  planned: { borderWidth: 1.5, borderColor: colors.textSecondary },
  missed: { backgroundColor: colors.surface },
  rest: { height: 2, marginVertical: 27, borderRadius: 0, backgroundColor: colors.track },
  split: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xl },
  metric: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  shrink: { flexShrink: 1 },
  unit: { marginBottom: 8 },
  macro: { flex: 1, gap: spacing.xs },
  log: { flexDirection: 'row', gap: 1, borderRadius: radius.lg, overflow: 'hidden' },
  cell: { flex: 1, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.surface },
  cellPressed: { backgroundColor: colors.raised },
});
