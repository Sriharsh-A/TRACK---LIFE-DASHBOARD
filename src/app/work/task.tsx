import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, NumberStepper, Screen, Section, TextField, spacing } from '@/ui';
import { longDate } from '@/features/career/domain/words';
import { confirm, goBack, inputFor, useAction } from '@/features/career/actions';
import { Links, Points, Tick, WithCareer } from '@/features/career/components/parts';
import { describeTask, type TaskInfo } from '@/features/career/domain/tasks';
import { face, FORGOTTEN_MS } from '@/features/career/domain/timer';
import { completeTask, deferTask, deleteTask, logStudy, reopenTask, skipTask } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';
import { useTimer } from '@/features/career/useTimer';

export default function TaskScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return (
    <WithCareer title="Task">
      {(c) => {
        const t = describeTask(key, c.data);
        return t ? <Task key={key} c={c} t={t} /> : <Screen back home="/career" title="Task"><AppText tone="secondary">This task no longer exists.</AppText></Screen>;
      }}
    </WithCareer>
  );
}

const VERB: Partial<Record<TaskInfo['kind'], string>> = { learn: 'LEARN', practice: 'EXERCISE', again: 'REPEAT', milestone: 'PROJECT STEP', mock: 'INTERVIEW PRACTICE', prep: 'INTERVIEW', ready: 'PREPARE', custom: 'YOUR TASK' };

function Task({ c, t }: { c: Career; t: TaskInfo }) {
  const timer = useTimer();
  const { error, setError, busy, run } = useAction();
  const [ticked, setTicked] = useState<string[]>([]);
  const [evidence, setEvidence] = useState('');
  /** What you typed. null = follow the timer. */
  const [typed, setTyped] = useState<string | null>(null);
  const row = c.data.tasks.find((x) => x.task_key === t.key);
  const milestoneDone = t.projectKey ? c.data.projects.find((p) => (p.template_slug ?? p.id) === t.projectKey)?.milestones.find((m) => t.key.endsWith(`:${m.key}`))?.done_on : null;
  const finished = row?.status === 'done' || !!milestoneDone;
  const spent = c.data.sessions.reduce((s, x) => s + (x.task_key === t.key ? x.minutes : 0), 0);
  const mine = timer.timer?.key === t.key;
  const other = timer.timer && !mine ? timer.timer : null;
  const measured = mine ? Math.round(timer.ms / 60_000) : 0;
  const minutes = typed ?? (measured ? String(measured) : '');
  const n = Number(minutes);
  const valid = Number.isInteger(n) && n >= 1 && n <= 1440;
  const all = t.done.every((d) => ticked.includes(d));
  const input = () => inputFor(t.key, c.data);
  const drop = async () => { if (mine) await timer.clear(); };

  const finish = () => {
    if (!all) return setError('Tick every line first. They say when this is finished.');
    if (!valid) return setError('Enter the minutes you worked on this today.');
    void run(async () => {
      await completeTask(input(), { minutes: n }, t.evidence ? evidence.trim() || row?.evidence || null : undefined);
      await drop();
    }, () => (t.kind === 'practice' || t.kind === 'again' ? router.replace({ pathname: '/work/quiz', params: { kind: 'check', module: t.module! } }) : goBack()));
  };
  const stop = () => {
    if (!valid) return setError('Enter the minutes you worked on this today.');
    void run(async () => {
      await logStudy(t, { minutes: n });
      await drop();
    }, goBack);
  };

  return (
    <Screen
      back home="/career" eyebrow={VERB[t.kind]} title={t.title}
      footer={finished ? undefined : (
        <>
          {error ? <AppText tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
          <View style={styles.row}>
            <Button label="Stop for today" variant="secondary" disabled={busy || !valid} accessibilityHint="Saves your time. The task stays open." onPress={stop} style={styles.flex} />
            <Button label="Finish" loading={busy} onPress={finish} style={styles.flex} />
          </View>
        </>
      )}
    >
      <View style={styles.gap}>
        <AppText variant="label" tone="secondary">{t.area}, about {t.estimate} minutes{spent ? `, ${spent} done` : ''}</AppText>
        {t.text ? <AppText>{t.text}</AppText> : null}
      </View>

      {finished ? (
        <Card>
          <View style={styles.gap}>
            <AppText variant="heading">Finished {longDate((row?.completed_on ?? milestoneDone)!)}</AppText>
            {row?.evidence ? <AppText selectable>{row.evidence}</AppText> : null}
            <Button label="Open it again" variant="secondary" loading={busy} onPress={() => void run(() => reopenTask(t.key))} />
          </View>
        </Card>
      ) : (
        <Card raised>
          <View style={styles.gap}>
            {other ? (
              <>
                <AppText variant="heading">Your timer runs for another task</AppText>
                <AppText tone="secondary">{other.title}, {face(timer.ms)}</AppText>
                <Button label="Open that task" variant="secondary" onPress={() => router.replace({ pathname: '/work/task', params: { key: other.key } })} />
              </>
            ) : (
              <>
                <AppText variant="poster" align="center" accessibilityLabel={`${measured} minutes`}>{face(mine ? timer.ms : 0)}</AppText>
                <Button label={timer.running ? 'Pause' : mine ? 'Continue' : 'Start timer'} variant="secondary" onPress={() => void run(() => (timer.running ? timer.pause() : timer.start(t.key, t.title)))} />
                {mine && timer.ms > FORGOTTEN_MS ? <AppText variant="caption" tone="warning">The timer ran for a long time. Correct the minutes if you stopped earlier.</AppText> : null}
              </>
            )}
            <NumberStepper label="Minutes today" text={minutes} onText={(x) => setTyped(x.replace(/\D/g, ''))} step={5} max={1440} />
          </View>
        </Card>
      )}

      {t.goals.length ? <Section title="Goals"><Points items={t.goals} /></Section> : null}
      {t.kind === 'mock' ? <Button label="Open the questions" variant="secondary" onPress={() => router.push('/work/interview')} /> : null}
      {t.kind === 'ready' ? <Button label={t.key === 'ready:intro' ? 'Open interviews' : 'Open resume'} variant="secondary" onPress={() => router.push(t.key === 'ready:intro' ? '/work/interview' : '/work/resume')} /> : null}
      {t.read.length ? <Section title="Material"><Links keys={t.read} title="Opens in your browser" /></Section> : null}
      {!finished && (t.done.length || t.evidence) ? (
        <Section title="Finished when">
          <View>{t.done.map((d) => <Tick key={d} label={d} on={ticked.includes(d)} onPress={() => setTicked(ticked.includes(d) ? ticked.filter((x) => x !== d) : [...ticked, d])} />)}</View>
          {t.outcome ? <AppText tone="secondary">{t.outcome}</AppText> : null}
          {t.evidence ? <TextField label={t.evidence} value={evidence} onChangeText={setEvidence} multiline maxLength={4000} placeholder="Optional, but useful for your resume" style={styles.notes} /> : null}
        </Section>
      ) : null}
      {finished ? null : (
        <View>
          <Button label="Not today" variant="ghost" accessibilityHint="Plans it again from tomorrow" onPress={() => void run(() => deferTask(input()), goBack)} />
          {t.kind === 'custom'
            ? <Button label="Delete task" variant="ghost" onPress={() => confirm('Delete this task?', 'The time you logged stays.', 'Delete', () => void run(async () => { await drop(); await deleteTask(t.key); }, goBack))} />
            : <Button label="Skip for good" variant="ghost" onPress={() => confirm('Skip this task?', 'It leaves your plan. You can open it again from its module or project.', 'Skip', () => void run(async () => { await drop(); await skipTask(input()); }, goBack))} />}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  gap: { gap: spacing.md },
  notes: { minHeight: 90, textAlignVertical: 'top', paddingTop: spacing.md },
});
