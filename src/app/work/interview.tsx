import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Choice, Row, Screen, Section, TextField, spacing } from '@/ui';
import { confirm, useAction } from '@/features/career/actions';
import { Links, Points, WithCareer } from '@/features/career/components/parts';
import { QUESTIONS, questionBySlug, TOPICS, type InterviewTopic } from '@/features/career/domain/interviewBank';
import type { InterviewAnswer } from '@/features/career/domain/types';
import { deleteAnswer, saveAnswer, type AnswerInput } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

interface Item extends AnswerInput { key: string; points: readonly string[]; row: InterviewAnswer | undefined }
const HOW = [[1, 'Not yet'], [2, 'Almost'], [3, 'Solid']] as const;

export default function InterviewScreen() {
  return <WithCareer title="Interviews">{(c) => <Bank c={c} />}</WithCareer>;
}

function Bank({ c: { data, today } }: { c: Career }) {
  const [topic, setTopic] = useState<InterviewTopic>('behaviour');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const items: Item[] = [
    ...QUESTIONS.map((q) => ({ key: q.slug, slug: q.slug, question: q.ask, topic: q.topic, points: q.points, row: data.answers.find((a) => a.question_slug === q.slug) })),
    ...data.answers.filter((a) => !a.question_slug || !questionBySlug.has(a.question_slug)).map((a) => ({ key: a.id, slug: null, id: a.id, question: a.question, topic: a.topic, points: [], row: a })),
  ];
  const solid = items.filter((i) => i.row?.confidence === 3).length;
  const now = data.answers.filter((a) => a.last_practised_on === today).length;
  // Unpractised and weak questions first.
  const next = [...items].sort((a, b) => (a.row?.confidence ?? 0) - (b.row?.confidence ?? 0) || (a.row?.last_practised_on ?? '').localeCompare(b.row?.last_practised_on ?? ''))[0]!;
  const list = items.filter((i) => i.topic === topic);
  return (
    <Screen back home="/career" title="Interviews">
      <AppText tone="secondary">Answer aloud in under two minutes. Then open the points and compare. Write notes, not full sentences: learned texts sound learned.</AppText>
      <Section title="Practice" note={`${solid} of ${items.length} solid`}>
        <AppText tone="secondary">{now ? `${now} practised today.` : 'Nothing practised today.'}</AppText>
        <Button size="large" label="Next question" onPress={() => { setTopic(next.topic); setOpen(next.key); }} />
      </Section>
      <Choice options={TOPICS} value={topic} onChange={(t) => { setTopic(t); setOpen(null); }} />
      <View>{list.map((i, n) => (
        <View key={i.key}>
          <Row label={i.question} detail={i.row?.practised ? `${HOW.find(([v]) => v === i.row!.confidence)?.[1] ?? ''}, practised ${i.row.practised === 1 ? 'once' : `${i.row.practised} times`}` : 'Not practised'} last={n === list.length - 1 && open !== i.key} hint={open === i.key ? 'Closes the question' : 'Opens the question'} onPress={() => setOpen(open === i.key ? null : i.key)} />
          {open === i.key ? <Answer item={i} /> : null}
        </View>
      ))}</View>
      {adding ? <AddQuestion topic={topic} done={() => setAdding(false)} /> : <Button label="Add your own question" variant="secondary" onPress={() => setAdding(true)} />}
      <Section title="How to structure a story"><Links keys={['star']} title="Situation, task, action, result" /></Section>
    </Screen>
  );
}

function Answer({ item }: { item: Item }) {
  const [shown, setShown] = useState(false);
  const saved = item.row?.answer ?? '';
  const [text, setText] = useState(saved);
  const { error, busy, run } = useAction();
  return (
    <Card style={styles.card}>
      <View style={styles.gap}>
        {item.points.length ? (shown ? <Points title="A good answer has" items={item.points} /> : <Button label="Show the points" variant="secondary" onPress={() => setShown(true)} />) : null}
        <TextField label="Your notes" value={text} onChangeText={setText} multiline maxLength={8000} style={styles.notes} />
        {text !== saved ? <Button label="Save notes" variant="secondary" loading={busy} onPress={() => void run(() => saveAnswer(item, { answer: text.trim() }), () => setText(text.trim()))} /> : null}
        <Choice label="I answered it aloud. How did it go?" options={HOW} value={null} onChange={(confidence) => void run(() => saveAnswer(item, { confidence }))} />
        {error ? <AppText tone="danger">{error}</AppText> : null}
        {item.id ? <Button label="Delete question" variant="ghost" onPress={() => confirm('Delete this question?', item.question, 'Delete', () => void run(() => deleteAnswer(item.id!)))} /> : null}
      </View>
    </Card>
  );
}

function AddQuestion({ topic, done }: { topic: InterviewTopic; done: () => void }) {
  const [text, setText] = useState('');
  const { error, busy, run } = useAction();
  return (
    <Card>
      <View style={styles.gap}>
        <TextField label={`New question in “${TOPICS.find(([t]) => t === topic)![1]}”`} value={text} onChangeText={setText} multiline maxLength={500} />
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <View style={styles.row}>
          <Button label="Cancel" variant="secondary" onPress={done} style={styles.flex} />
          <Button label="Save" loading={busy} disabled={!text.trim()} onPress={() => void run(() => saveAnswer({ slug: null, question: text.trim(), topic }, {}), done)} style={styles.flex} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, card: { marginVertical: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 }, notes: { minHeight: 90, textAlignVertical: 'top', paddingTop: spacing.md } });
