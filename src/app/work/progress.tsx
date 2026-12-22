import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, BarChart, Button, Card, Choice, IconButton, NumberStepper, ProgressBar, Row, Screen, Section, Stat, TextField, spacing } from '@/ui';
import { addDays, shortDate } from '@/features/fitness/domain/dates';
import { confirm, useAction } from '@/features/career/actions';
import { WithCareer } from '@/features/career/components/parts';
import { accuracy, hours, minutesBySkill, streak, weeks } from '@/features/career/domain/analytics';
import { funnel } from '@/features/career/domain/applications';
import { moduleBySlug, SKILL_NAME, SKILL_SLUGS, type SkillSlug } from '@/features/career/domain/curriculum';
import { STAGE_LABEL } from '@/features/career/domain/progress';
import { deleteSession, logStudy } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function ProgressScreen() {
  return <WithCareer title="Progress">{(c) => <Progress c={c} />}</WithCareer>;
}

const share = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;

function Progress({ c: { data, today, skills, states } }: { c: Career }) {
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(false);
  const { error, run } = useAction();
  const list = weeks(data, today);
  const did = list.reduce((t, w) => t + w.did, 0);
  const had = list.reduce((t, w) => t + w.had, 0);
  const total = data.sessions.reduce((t, s) => t + s.minutes, 0);
  const spent = minutesBySkill(data);
  const most = Math.max(1, ...spent.map((s) => s.minutes));
  const right = accuracy(data);
  const all = [...states.values()];
  const proven = all.filter((s) => s.evidence === 'proven' || s.evidence === 'kept').length;
  const studied = all.filter((s) => s.learned).length;
  const weak = skills.flatMap((s) => s.weak);
  const f = funnel(data.applications);
  const finished = data.projects.filter((p) => p.status === 'completed' || p.status === 'published').length;
  const sessions = [...data.sessions].sort((a, b) => b.started_at.localeCompare(a.started_at));
  return (
    <Screen back home="/career" title="Progress">
      <View style={styles.row}>
        <Stat label="Studied" value={total ? hours(total).split(' ')[0]! : null} unit={total ? hours(total).split(' ')[1] : undefined} />
        <Stat label="Days in a row" value={String(streak(data, today))} />
        <Stat label="Right answers" value={right ? share(right.rate, 1) : null} note={right ? `${right.tests} checks` : 'After 3 checks'} />
      </View>

      <Section title="Hours by week" note={had ? `${share(did, had)} of your time` : undefined}>
        {total ? <BarChart bars={list.map((w) => ({ short: shortDate(w.week).split(' ')[0]!, y: Math.round((w.did / 60) * 10) / 10, label: `Week of ${shortDate(w.week)}` }))} goal={Math.round((Math.max(...list.map((w) => w.had)) / 60) * 10) / 10} format={(y) => `${y} h`} summary={`Study hours for ${list.length} weeks. ${list.map((w) => `Week of ${shortDate(w.week)}: ${hours(w.did)}`).join('. ')}`} /> : <AppText tone="secondary">Your study time appears here after the first session.</AppText>}
      </Section>

      <Section title="Studied and proven">
        <View style={styles.row}>
          <Stat label="Studied" value={String(studied)} note="lessons" />
          <Stat label="Proven" value={String(proven)} note="exercise and check" />
          <Stat label="Projects" value={String(finished)} note="finished" />
        </View>
        {weak.length ? <View><AppText variant="label" tone="secondary">Weak spots</AppText>{weak.map((slug, i) => <Row key={slug} label={moduleBySlug.get(slug)!.title} detail={SKILL_NAME[moduleBySlug.get(slug)!.skill]} last={i === weak.length - 1} onPress={() => router.push({ pathname: '/work/module', params: { slug } })} />)}</View> : null}
      </Section>

      <Section title="Skills">
        <View>{skills.map((s, i) => <Row key={s.slug} label={SKILL_NAME[s.slug]} detail={STAGE_LABEL[s.stage]} value={`${s.passed} of ${s.total}`} last={i === skills.length - 1} />)}</View>
        <AppText variant="caption" tone="secondary">Working knowledge means most checks are passed. Demonstrated also needs a finished project.</AppText>
      </Section>

      {spent.length ? <Section title="Where your time went"><View style={styles.gap}>{spent.map((s) => <View key={s.skill} style={styles.small}><View style={styles.between}><AppText>{SKILL_NAME[s.skill]}</AppText><AppText variant="number" tone="secondary">{hours(s.minutes)}</AppText></View><ProgressBar progress={s.minutes / most} label={`${SKILL_NAME[s.skill]}, ${hours(s.minutes)}`} /></View>)}</View></Section> : null}

      <Section title="Applications">
        {f.sent ? (
          <>
            <View style={styles.row}><Stat label="Sent" value={String(f.sent)} /><Stat label="Answers" value={String(f.replied)} note={share(f.replied, f.sent)} /><Stat label="Interviews" value={String(f.interviews)} note={share(f.interviews, f.sent)} /></View>
            <AppText variant="caption" tone="secondary">{f.sent < 10 ? 'Too few to judge. Look again after ten.' : f.replied / f.sent < 0.1 ? 'Few answers so far. Match your resume more closely to each job text, and ask someone to read it.' : f.interviews && !f.offers ? 'Your resume opens doors. Put more time into interview practice.' : 'Keep going, and keep the follow-ups.'}</AppText>
          </>
        ) : <AppText tone="secondary">Numbers appear after your first application.</AppText>}
      </Section>

      <Section title="Study log" note={sessions.length ? `${sessions.length} entries` : undefined}>
        {error ? <AppText tone="danger">{error}</AppText> : null}
        {adding ? <AddTime today={today} done={() => setAdding(false)} /> : <Button label="Add study time" variant="secondary" onPress={() => setAdding(true)} />}
        {sessions.length ? <View>{sessions.slice(0, more ? 100 : 6).map((s, i, l) => <Row key={s.id} label={s.title ?? 'Study'} detail={shortDate(s.studied_on)} value={`${s.minutes} min`} last={i === l.length - 1} right={<IconButton icon="close" tone="plain" label={`Delete ${s.title ?? 'entry'}, ${s.minutes} minutes`} onPress={() => confirm('Delete this entry?', 'Only the time is removed. Finished tasks stay finished.', 'Delete', () => void run(() => deleteSession(s.id)))} />} />)}</View> : null}
        {sessions.length > 6 ? <Button label={more ? 'Show less' : 'Show more'} variant="ghost" onPress={() => setMore(!more)} /> : null}
      </Section>
    </Screen>
  );
}

/** Time you studied without the timer, also for yesterday. */
function AddTime({ today, done }: { today: string; done: () => void }) {
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [skill, setSkill] = useState<SkillSlug | null>(null);
  const [ago, setAgo] = useState(0);
  const { error, setError, busy, run } = useAction();
  const n = Number(minutes);
  const save = () => {
    if (!Number.isInteger(n) || n < 1 || n > 960) return setError('Enter between 1 and 960 minutes.');
    void run(() => logStudy({ key: '', title: title.trim() || (skill ? SKILL_NAME[skill] : 'Study'), skill: skill ?? undefined }, { minutes: n }, addDays(today, -ago)), done);
  };
  return (
    <Card raised><View style={styles.gap}>
      <TextField label="What did you study?" value={title} onChangeText={setTitle} maxLength={200} />
      <NumberStepper label="Minutes" text={minutes} onText={(t) => setMinutes(t.replace(/\D/g, ''))} step={5} max={960} />
      <Choice options={[[0, 'Today'], [1, 'Yesterday'], [2, '2 days ago']]} value={ago} onChange={setAgo} />
      <Choice label="Skill (optional)" options={SKILL_SLUGS.map((s) => [s, SKILL_NAME[s]] as const)} value={skill} onChange={(s) => setSkill(s === skill ? null : s)} />
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <View style={styles.flexRow}><Button label="Cancel" variant="secondary" onPress={done} style={styles.flex} /><Button label="Save" loading={busy} onPress={save} style={styles.flex} /></View>
    </View></Card>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.md }, flexRow: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 }, gap: { gap: spacing.md }, small: { gap: spacing.sm }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } });
