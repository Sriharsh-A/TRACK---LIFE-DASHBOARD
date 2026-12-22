import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, Choice, NumberStepper, Row, Screen, Section, Stat, TextField, spacing } from '@/ui';
import { shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { useAction } from '@/features/career/actions';
import { TaskRow, WithCareer } from '@/features/career/components/parts';
import { hours } from '@/features/career/domain/analytics';
import { goalDate, type DayPlan } from '@/features/career/domain/planner';
import { longDate, verdictText } from '@/features/career/domain/words';
import { addTask, setDay } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function PlanScreen() {
  return <WithCareer title="Your plan">{(c) => <Plan c={c} />}</WithCareer>;
}

function Plan({ c }: { c: Career }) {
  const { data, forecast: f, sim, today, load } = c;
  const week = [c.plan, ...sim.days.slice(1, 7)];
  const [open, setOpen] = useState(today);
  const edit = (step: string) => () => router.push({ pathname: '/work/setup', params: { step } });
  const from = data.profile.apply_from;
  return (
    <Screen back home="/career" title="Your plan">
      <View style={styles.gap}>
        <View style={styles.row}>
          <Stat label="Core work left" value={String(f.needHours)} unit="hours" />
          <Stat label="Days left" value={f.daysLeft === null ? null : String(Math.max(0, f.daysLeft))} />
        </View>
        <AppText tone={f.verdict === 'late' || f.verdict === 'no_time' ? 'warning' : 'secondary'}>{verdictText(f)}</AppText>
        {f.verdict === 'late' && f.after.length ? <AppText variant="caption" tone="secondary">After your date: {f.after.slice(0, 5).join(', ')}{f.after.length > 5 ? ` and ${f.after.length - 5} more` : ''}.</AppText> : null}
        {load.reason ? <AppText variant="caption" tone="secondary">{load.reason}</AppText> : null}
      </View>

      <Section title="Next seven days" note="Tap a day">
        <View>{week.map((d, i) => <Day key={d.date} d={d} today={d.date === today} open={open === d.date} own={data.days.some((x) => x.study_date === d.date)} last={i === 6} onPress={() => setOpen(open === d.date ? '' : d.date)} />)}</View>
        <AppText variant="caption" tone="secondary">Later days are a forecast. They change with what you finish.</AppText>
      </Section>

      <AddTask key={open} day={open || today} today={today} />

      <Section title="Change the plan">
        <View>
          <Row label="Target dates" detail={[['internship', 'Internship'] as const, ['job', 'Job'] as const].map(([k, l]) => (goalDate(data, k) ? `${l} ${longDate(goalDate(data, k)!)}` : null)).filter(Boolean).join(', ') || 'Not set'} onPress={edit('goals')} />
          <Row label="Weekly hours" value={hours(data.profile.availability[data.profile.availability.length - 1]?.minutes.reduce((a, b) => a + b, 0) ?? 0)} onPress={edit('time')} />
          <Row label="What you know" detail="Your own rating for each skill" onPress={edit('skills')} />
          <Row label="Applications" detail={from ? `${data.profile.weekly_applications} a week, from ${longDate(from)}` : 'Not planned'} onPress={edit('applying')} />
          <Row label="Order of skills" detail="Put a skill first, later or leave it out" last onPress={() => router.push('/work/roadmap')} />
        </View>
      </Section>
    </Screen>
  );
}

function Day({ d, today, open, own, last, onPress }: { d: DayPlan; today: boolean; open: boolean; own: boolean; last: boolean; onPress: () => void }) {
  return (
    <View>
      <Row label={today ? 'Today' : weekdayName(d.date)} detail={shortDate(d.date)} value={d.tasks.length ? `${d.tasks.length} ${d.tasks.length === 1 ? 'task' : 'tasks'}, ${d.minutes} min` : d.available ? 'Nothing planned' : 'Free'} last={last && !open} hint={open ? 'Closes the day' : 'Shows the tasks'} onPress={onPress} />
      {open ? (
        <Card style={styles.card}>
          <View style={styles.gap}>
            <View>{d.tasks.map((t, i) => <TaskRow key={t.key} task={t} today={today} last={i === d.tasks.length - 1} />)}</View>
            <Hours key={`${d.date}${d.available}${own}`} d={d} own={own} />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

/** Other hours for this one day. */
function Hours({ d, own }: { d: DayPlan; own: boolean }) {
  const [text, setText] = useState(String(d.available));
  const { error, setError, busy, run } = useAction();
  const n = Number(text);
  const save = () => (Number.isInteger(n) && text && n >= 0 && n <= 960 ? void run(() => setDay(d.date, n)) : setError('Enter minutes between 0 and 960.'));
  return (
    <View style={styles.gap}>
      <NumberStepper label="Study time this day, minutes" text={text} onText={(t) => setText(t.replace(/\D/g, ''))} step={15} max={960} />
      {error ? <AppText tone="danger">{error}</AppText> : null}
      {n !== d.available ? <Button label="Save for this day" variant="secondary" loading={busy} onPress={save} /> : null}
      {own && n === d.available ? <Button label="Back to my normal week" variant="ghost" loading={busy} onPress={() => void run(() => setDay(d.date, null))} /> : null}
    </View>
  );
}

function AddTask({ day, today }: { day: string; today: string }) {
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(30);
  const { error, busy, run } = useAction();
  return (
    <Section title="Add your own task" note={day === today ? 'Today' : weekdayName(day)}>
      <TextField label="What will you do?" value={title} onChangeText={setTitle} maxLength={200} placeholder="Finish chapter 2 questions" />
      <Choice label="Minutes" options={[[15, '15'], [30, '30'], [45, '45'], [60, '60'], [90, '90']]} value={minutes} onChange={setMinutes} />
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <Button label="Add task" variant="secondary" loading={busy} disabled={!title.trim()} onPress={() => void run(() => addTask(title, minutes, day), () => setTitle(''))} />
    </Section>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.lg }, gap: { gap: spacing.md }, card: { marginVertical: spacing.md } });
