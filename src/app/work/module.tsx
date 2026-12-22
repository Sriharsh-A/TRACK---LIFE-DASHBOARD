import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Icon, Row, Screen, Section, TextField, colors, spacing } from '@/ui';
import { shortDate } from '@/features/fitness/domain/dates';
import { useAction } from '@/features/career/actions';
import { Links, Points, WithCareer } from '@/features/career/components/parts';
import { CHECK_MINUTES, moduleBySlug, SKILL_NAME, type Module } from '@/features/career/domain/curriculum';
import { EVIDENCE_LABEL } from '@/features/career/domain/progress';
import { saveModule } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function ModuleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const m = moduleBySlug.get(slug);
  if (!m) return <Screen back home="/career" title="Module"><AppText tone="secondary">This module does not exist.</AppText></Screen>;
  return <WithCareer title={m.title}>{(c) => <Detail key={slug} c={c} m={m} />}</WithCareer>;
}

function Detail({ c, m }: { c: Career; m: Module }) {
  const s = c.states.get(m.slug)!;
  const row = c.data.modules.find((x) => x.slug === m.slug);
  const [notes, setNotes] = useState(row?.notes ?? '');
  const { error, busy, run } = useAction();
  const tests = c.data.assessments.filter((a) => a.module_slug === m.slug && a.kind !== 'placement').sort((a, b) => b.taken_at.localeCompare(a.taken_at));
  const evidence = c.data.tasks.find((t) => t.task_key === `practice:${m.slug}`)?.evidence;
  const step = (kind: 'learn' | 'practice') => () => router.push({ pathname: '/work/task', params: { key: `${kind}:${m.slug}` } });
  const check = () => router.push({ pathname: '/work/quiz', params: { kind: s.reviewOn ? 'review' : 'check', module: m.slug } });
  const nextStep = s.skipped ? null : s.complete ? null : !s.learned && !s.claimed ? { label: 'Start learning', go: step('learn') } : !s.practised && !s.claimed ? { label: 'Do the exercise', go: step('practice') } : { label: 'Take the check', go: check };
  const mark = (on: boolean) => (on ? <Icon name="check" size={20} color={colors.accent} strokeWidth={2.5} /> : undefined);

  return (
    <Screen back home="/career" eyebrow={SKILL_NAME[m.skill].toUpperCase()} title={m.title} footer={nextStep ? <Button size="large" label={nextStep.label} onPress={nextStep.go} /> : undefined}>
      <View style={styles.gap}>
        <AppText variant="label" tone={s.weak ? 'warning' : s.evidence === 'proven' || s.evidence === 'kept' ? 'accent' : 'secondary'}>{s.skipped ? 'Skipped' : s.weak ? 'Your last check showed gaps' : EVIDENCE_LABEL[s.evidence]}</AppText>
        <Points title="You will be able to" items={m.goals} />
      </View>
      <Section title="Three steps">
        <View>
          <Row label="Learn" value={`${m.learn.minutes} min`} detail={m.learn.text} trailing={mark(s.learned)} onPress={step('learn')} />
          <Row label="Exercise" value={`${m.practice.minutes} min`} detail={m.practice.text} trailing={mark(s.practised)} onPress={step('practice')} />
          <Row label={s.reviewOn ? 'Review' : 'Check'} value={`${CHECK_MINUTES} min`} detail={s.reviewOn ? `Passed. Next review ${shortDate(s.reviewOn)}.` : `${m.quiz.length} questions, one mistake allowed`} trailing={mark(s.complete && !s.skipped)} last onPress={check} />
        </View>
      </Section>
      <Section title="Finished when"><Points items={m.practice.done} /><AppText tone="secondary">{m.practice.outcome}</AppText></Section>
      {evidence ? <Section title="Your result"><AppText selectable>{evidence}</AppText></Section> : null}
      {tests.length ? <Section title="Results"><View>{tests.slice(0, 5).map((t, i, all) => <Row key={t.id} label={t.kind === 'review' ? 'Review' : 'Check'} value={`${t.score} of ${t.max_score}`} detail={shortDate(t.taken_on)} last={i === all.length - 1} />)}</View></Section> : null}
      <Section title="Material"><Links keys={[...new Set([...m.learn.read, ...m.practice.read])]} title="Opens in your browser" /></Section>
      <Section title="Notes">
        <View style={styles.gap}>
          <TextField label="What you want to remember" value={notes} onChangeText={setNotes} multiline maxLength={8000} style={styles.notes} />
          {notes !== (row?.notes ?? '') ? <Button label="Save notes" variant="secondary" loading={busy} onPress={() => void run(() => saveModule(m.slug, { notes: notes.trim() || null }))} /> : null}
          {error ? <AppText tone="danger">{error}</AppText> : null}
        </View>
      </Section>
      {s.complete && !s.skipped ? null : (
        <Card>
          <View style={styles.gap}>
            {s.skipped ? (
              <Button label="Plan this module again" variant="secondary" onPress={() => void run(() => saveModule(m.slug, { status: 'available' }))} />
            ) : (
              <>
                {row?.known_source ? <Button label="Plan the lesson and exercise too" variant="secondary" onPress={() => void run(() => saveModule(m.slug, { known_source: null }))} />
                  : s.claimed ? <AppText variant="caption" tone="secondary">You rated yourself strong in {SKILL_NAME[m.skill]}, so only the check is planned.</AppText>
                    : <Button label="I know this already" variant="secondary" accessibilityHint="Plans only the check" onPress={() => void run(() => saveModule(m.slug, { known_source: 'self' }))} />}
                <Button label="Skip this module" variant="ghost" onPress={() => void run(() => saveModule(m.slug, { status: 'skipped' }))} />
              </>
            )}
          </View>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, notes: { minHeight: 110, textAlignVertical: 'top', paddingTop: spacing.md } });
