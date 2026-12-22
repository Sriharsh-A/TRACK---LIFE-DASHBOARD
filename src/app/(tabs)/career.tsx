import { Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { AppText, Button, Card, Gauge, Icon, ProgressBar, Row, Screen, Section, SetTrack, colors, radius, spacing, type IconName } from '@/ui';
import { addDays, daysBetween, shortDate, weekdayName, weekStart } from '@/features/fitness/domain/dates';
import { taskHref } from '@/features/career/actions';
import { TaskRow, WithCareer } from '@/features/career/components/parts';
import { hours, streak, weeks } from '@/features/career/domain/analytics';
import { attention, funnel } from '@/features/career/domain/applications';
import { SKILL_NAME } from '@/features/career/domain/curriculum';
import { availableOn, coreDeadline, goalDate, minutesOn, milestonesOf, projectKeyOf } from '@/features/career/domain/planner';
import { STAGE_LABEL } from '@/features/career/domain/progress';
import { TEMPLATES } from '@/features/career/domain/projects';
import { verdictText } from '@/features/career/domain/words';
import type { Career } from '@/features/career/useCareer';
import { useTimer } from '@/features/career/useTimer';
import { useSync } from '@/stores/syncStore';

export default function CareerScreen() {
  return <WithCareer title="Career" tab>{(c) => <Dashboard c={c} />}</WithCareer>;
}

function Dashboard({ c }: { c: Career }) {
  const { data, today, plan, forecast, skills, load } = c;
  const sync = useSync();
  const { timer, running } = useTimer();
  const next = plan.tasks.find((t) => !t.done);
  const left = plan.tasks.reduce((t, x) => t + (x.done ? 0 : x.minutes), 0);
  const core = skills.filter((s) => ['excel', 'sql', 'powerbi', 'viz', 'business'].includes(s.slug));
  const week = weeks(data, today, 1)[0];
  const days = streak(data, today);
  const sent = data.applications.filter((a) => a.applied_on && a.applied_on >= weekStart(today)).length;
  const urgent = attention(data, today).slice(0, 3);
  const f = funnel(data.applications);
  const project = currentProject(c);
  const alarm = forecast.verdict === 'late' || forecast.verdict === 'no_time' || forecast.verdict === 'tight';

  return (
    <Screen quiet title="Career" refreshing={sync.running} onRefresh={() => void sync.syncNow()}>
      <Hero c={c} />

      {alarm ? (
        <Section title={forecast.verdict === 'tight' ? 'It will be close' : 'The date does not fit'} hint="Opens the plan" onPress={() => router.push('/work/plan')}>
          <AppText tone={forecast.verdict === 'tight' ? 'secondary' : 'warning'}>{verdictText(forecast)}</AppText>
        </Section>
      ) : null}

      <Card raised={!!next}>
        <View style={styles.between}>
          <AppText variant="label" tone="secondary">Today</AppText>
          {plan.tasks.length ? <AppText variant="number" tone="secondary">{left ? `${left} min left` : 'All done'}</AppText> : null}
        </View>
        {plan.tasks.length ? (
          <View>{plan.tasks.map((t, i) => <TaskRow key={t.key} task={t} last={i === plan.tasks.length - 1} />)}</View>
        ) : (
          <View style={styles.free}>
            <AppText variant="display">{plan.available ? 'Nothing planned' : 'Free day'}</AppText>
            <AppText tone="secondary">{plan.available ? 'All planned work is finished. Add your own task or a project.' : 'You planned no study time for today.'}</AppText>
          </View>
        )}
        {load.reason ? <AppText variant="caption" tone="secondary" style={styles.note}>{load.reason}</AppText> : null}
        {timer ? (
          <Button size="large" label={running ? 'Back to your session' : 'Continue your session'} onPress={() => router.push({ pathname: '/work/task', params: { key: timer.key } })} style={styles.action} />
        ) : next ? (
          <Button size="large" label="Start" accessibilityHint={next.title} onPress={() => router.push(taskHref(next))} style={styles.action} />
        ) : null}
      </Card>

      <Section title="This week" note={week ? `${hours(week.did)} of ${hours(weekMinutes(c))}` : undefined} hint="Opens the plan" onPress={() => router.push('/work/plan')}>
        <WeekBars c={c} />
        {days > 1 ? <AppText variant="caption" tone="secondary">{days} study days in a row. Days you keep free do not break it.</AppText> : null}
      </Section>

      <Section title="Skills" note="Roadmap" hint="Opens the roadmap" onPress={() => router.push('/work/roadmap')}>
        <View style={styles.gap}>
          {core.map((s) => (
            <View key={s.slug} style={styles.skill}>
              <View style={styles.between}>
                <AppText>{SKILL_NAME[s.slug]}</AppText>
                <AppText variant="number" tone="secondary">{s.passed} of {s.total}</AppText>
              </View>
              <ProgressBar progress={s.share} label={`${SKILL_NAME[s.slug]}, ${STAGE_LABEL[s.stage]}`} />
            </View>
          ))}
        </View>
      </Section>

      <Section title="Portfolio" note="Projects" hint="Opens your projects" onPress={() => router.push('/work/projects')}>
        {project ? (
          <View style={styles.skill}>
            <AppText>{project.title}</AppText>
            <SetTrack groups={[{ key: 'm', total: project.total, done: project.done, active: project.done > 0 }]} label={`${project.done} of ${project.total} steps done`} />
            <AppText variant="caption" tone="secondary">{project.done ? `${project.done} of ${project.total} steps done` : 'Starts when its topic is behind you'}</AppText>
          </View>
        ) : <AppText tone="secondary">All suggested projects are finished. Add your own.</AppText>}
      </Section>

      <Section title="Applications" note={data.profile.apply_from && data.profile.apply_from > today ? `From ${shortDate(data.profile.apply_from)}` : `${sent} of ${data.profile.weekly_applications} this week`} hint="Opens your applications" onPress={() => router.push('/work/applications')}>
        {f.sent ? (
          <View style={styles.split}>
            <Count value={f.sent} label="Sent" />
            <Count value={f.replied} label="Answers" />
            <Count value={f.interviews} label="Interviews" />
            <Count value={f.offers} label="Offers" />
          </View>
        ) : <AppText tone="secondary">Save jobs you like now. Their texts show you what to learn.</AppText>}
        {urgent.length ? <View>{urgent.map((u, i) => <Row key={u.key} label={u.title} detail={u.detail} value={u.on === today ? 'Today' : shortDate(u.on)} last={i === urgent.length - 1} onPress={() => router.push({ pathname: '/work/application', params: { id: u.id } })} />)}</View> : null}
      </Section>

      <View style={styles.log}>
        <Quick icon="history" label="Review" to="/work/revision" />
        <Quick icon="person" label="Interviews" to="/work/interview" />
        <Quick icon="career" label="Resume" to="/work/resume" />
        <Quick icon="calendar" label="Progress" to="/work/progress" />
      </View>
    </Screen>
  );
}

/** Days until the date this plan works towards, and how much of the work is proven. */
function Hero({ c }: { c: Career }) {
  const { data, today, forecast, skills } = c;
  const target = coreDeadline(data);
  const type = goalDate(data, 'internship') ? 'Internship' : 'Job';
  const core = skills.filter((s) => ['excel', 'sql', 'powerbi', 'viz', 'business'].includes(s.slug));
  const passed = core.reduce((t, s) => t + s.passed, 0);
  const total = core.reduce((t, s) => t + s.total, 0);
  const left = target ? daysBetween(today, target) : null;
  const job = type === 'Internship' ? goalDate(data, 'job') : null;
  return (
    <Pressable onPress={() => router.push('/work/plan')} accessibilityRole="button" accessibilityHint="Opens the plan" accessibilityLabel={`${left === null ? 'No target date' : left >= 0 ? `${left} days to your ${type.toLowerCase()} target` : 'Your target date has passed'}. ${passed} of ${total} core modules proven. ${verdictText(forecast)}`} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
      <AppText variant="label" tone="secondary">{target ? `${type} target, ${shortDate(target)}` : 'Core skills'}</AppText>
      <View style={styles.big}>
        <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit style={styles.shrink}>{left === null ? passed : Math.max(0, left)}</AppText>
        <AppText variant="number" tone="secondary" style={styles.unit}>{left === null ? `of ${total} modules` : left === 1 ? 'day' : 'days'}</AppText>
      </View>
      <Gauge progress={total ? passed / total : 0} label={`Core modules proven, ${passed} of ${total}`} height={44} />
      <View style={styles.between}>
        <AppText variant="number" tone="secondary">{passed} of {total} core modules passed</AppText>
        <AppText variant="number">{total ? Math.round((passed / total) * 100) : 0}%</AppText>
      </View>
      {forecast.verdict === 'on_track' || forecast.verdict === 'done' ? <AppText variant="caption" tone="secondary">{verdictText(forecast)}</AppText> : null}
      {job ? <AppText variant="caption" tone="secondary">Full-time job target: {shortDate(job)}, in {Math.max(0, daysBetween(today, job))} days</AppText> : null}
    </Pressable>
  );
}

function weekMinutes({ data, today }: Career) {
  const start = weekStart(today);
  let t = 0;
  for (let d = 0; d < 7; d++) t += availableOn(data, addDays(start, d));
  return t;
}

/** Outline = time you planned, filled = time you studied. */
function WeekBars({ c: { data, today } }: { c: Career }) {
  const start = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((date) => ({ date, had: availableOn(data, date), did: minutesOn(data, date) }));
  const max = Math.max(60, ...days.map((d) => Math.max(d.had, d.did)));
  return (
    <View style={styles.week}>
      {days.map((d, i) => (
        <View key={d.date} style={styles.day} accessible accessibilityLabel={`${weekdayName(d.date)}${d.date === today ? ', today' : ''}: ${d.did} of ${d.had} minutes`}>
          <View style={styles.column}>
            <View style={[styles.had, { height: `${(d.had / max) * 100}%` }]} />
            <View style={[styles.did, { height: `${(d.did / max) * 100}%` }]} />
          </View>
          <AppText variant={d.date === today ? 'bodyStrong' : 'body'} tone={d.date === today ? 'primary' : 'secondary'}>{'MTWTFSS'[i]}</AppText>
        </View>
      ))}
    </View>
  );
}

function currentProject({ data }: Career): { title: string; done: number; total: number } | null {
  const own = data.projects.filter((p) => p.status === 'in_progress' && p.milestones.length);
  const best = own.sort((a, b) => b.milestones.filter((m) => m.done_on).length - a.milestones.filter((m) => m.done_on).length)[0];
  if (best) return { title: best.title, done: best.milestones.filter((m) => m.done_on).length, total: best.milestones.length };
  const next = TEMPLATES.find((t) => !data.projects.some((p) => projectKeyOf(p) === t.slug && p.status !== 'idea'));
  return next ? { title: next.title, done: 0, total: milestonesOf(next.slug, undefined).length } : null;
}

const Count = ({ value, label }: { value: number; label: string }) => (
  <View style={styles.flex} accessible accessibilityLabel={`${value} ${label}`}>
    <AppText variant="metric">{value}</AppText>
    <AppText variant="caption" tone="secondary">{label}</AppText>
  </View>
);

function Quick({ icon, label, to }: { icon: IconName; label: string; to: Href }) {
  return (
    <Pressable onPress={() => router.push(to)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.cell, pressed && styles.cellPressed]}>
      <Icon name={icon} size={24} color={colors.textPrimary} />
      <AppText variant="label" numberOfLines={1} adjustsFontSizeToFit>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: spacing.lg },
  pressed: { opacity: 0.6 },
  hero: { gap: spacing.sm, marginBottom: spacing.sm },
  big: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  shrink: { flexShrink: 1 },
  unit: { marginBottom: spacing.lg },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  free: { gap: spacing.sm, paddingVertical: spacing.md },
  note: { marginTop: spacing.sm },
  action: { marginTop: spacing.lg },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: spacing.sm },
  column: { alignSelf: 'stretch', height: 72, justifyContent: 'flex-end' },
  had: { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: 2, borderRadius: radius.xs, borderWidth: 1, borderColor: colors.lineStrong },
  did: { borderRadius: radius.xs, backgroundColor: colors.accent },
  skill: { gap: spacing.sm },
  split: { flexDirection: 'row', gap: spacing.md },
  log: { flexDirection: 'row', gap: 1, borderRadius: radius.lg, overflow: 'hidden' },
  cell: { flex: 1, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs, backgroundColor: colors.surface },
  cellPressed: { backgroundColor: colors.raised },
});
