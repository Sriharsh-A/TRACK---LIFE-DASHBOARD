import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, Choice, IconButton, Row, Screen, Section, TextField, spacing } from '@/ui';
import { shortDate } from '@/features/fitness/domain/dates';
import { confirm, useAction } from '@/features/career/actions';
import { WithCareer } from '@/features/career/components/parts';
import { moduleBySlug, SKILL_NAME, SKILL_SLUGS, type SkillSlug } from '@/features/career/domain/curriculum';
import { REVIEW_TOPICS } from '@/features/career/domain/planner';
import type { RevisionCard } from '@/features/career/domain/types';
import { addCard, deleteCard, reviewCard } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function RevisionScreen() {
  return <WithCareer title="Review">{(c) => <Revision c={c} />}</WithCareer>;
}

function Revision({ c: { data, states, today } }: { c: Career }) {
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  const { error, run } = useAction();
  const planned = [...states.values()].filter((s) => s.reviewOn).sort((a, b) => a.reviewOn!.localeCompare(b.reviewOn!));
  const due = planned.filter((s) => s.reviewOn! <= today).slice(0, REVIEW_TOPICS);
  const later = planned.filter((s) => s.reviewOn! > today);
  const cards = [...data.cards].sort((a, b) => a.due_on.localeCompare(b.due_on));
  const card = cards.find((x) => x.due_on <= today);
  const waiting = cards.filter((x) => x.due_on <= today).length;
  return (
    <Screen back home="/career" title="Review">
      <AppText tone="secondary">What you passed comes back after 3, 7, 21, 60 and 120 days. A mistake brings it back sooner.</AppText>
      <Section title="Topics" note={due.length ? `${due.length} due` : 'None due'}>
        {due.length ? (
          <>
            <View>{due.map((s, i) => <Row key={s.module.slug} label={s.module.title} detail={SKILL_NAME[s.module.skill]} last={i === due.length - 1} />)}</View>
            <Button size="large" label="Start review" onPress={() => router.push({ pathname: '/work/quiz', params: { kind: 'review', modules: due.map((s) => s.module.slug).join(',') } })} />
          </>
        ) : <AppText tone="secondary">{later[0] ? `Next: ${moduleBySlug.get(later[0].module.slug)!.title}, ${shortDate(later[0].reviewOn!)}` : 'Topics appear here after you pass their check.'}</AppText>}
      </Section>

      <Section title="Your cards" note={waiting ? `${waiting} due` : cards.length ? 'None due' : undefined}>
        {card ? <Flip key={card.id + card.due_on} card={card} onAnswer={(knew) => void run(() => reviewCard(card, knew))} /> : <AppText tone="secondary">{cards.length ? `Next card: ${shortDate(cards[0]!.due_on)}` : 'Write down formulas, definitions and mistakes. Your own words stay longest.'}</AppText>}
        {error ? <AppText tone="danger">{error}</AppText> : null}
        {adding ? <AddCard done={() => setAdding(false)} /> : <Button label="Add a card" variant="secondary" onPress={() => setAdding(true)} />}
        {cards.length ? <Button label={all ? 'Hide the list' : `Show all ${cards.length} cards`} variant="ghost" onPress={() => setAll(!all)} /> : null}
        {all ? <View>{cards.map((x, i) => <Row key={x.id} label={x.front} detail={`${x.skill_slug ? `${SKILL_NAME[x.skill_slug]} · ` : ''}${shortDate(x.due_on)}`} last={i === cards.length - 1} right={<IconButton icon="close" tone="plain" label={`Delete card ${x.front}`} onPress={() => confirm('Delete this card?', x.front, 'Delete', () => void run(() => deleteCard(x.id)))} />} />)}</View> : null}
      </Section>
    </Screen>
  );
}

function Flip({ card, onAnswer }: { card: RevisionCard; onAnswer: (knew: boolean) => void }) {
  const [shown, setShown] = useState(false);
  return (
    <Card raised>
      <View style={styles.gap}>
        <AppText variant="label" tone="secondary">{card.skill_slug ? SKILL_NAME[card.skill_slug] : 'Card'}</AppText>
        <AppText variant="title">{card.front}</AppText>
        {shown ? (
          <>
            <AppText>{card.back}</AppText>
            <View style={styles.row}>
              <Button label="Did not know" variant="secondary" onPress={() => onAnswer(false)} style={styles.flex} />
              <Button label="Knew it" onPress={() => onAnswer(true)} style={styles.flex} />
            </View>
          </>
        ) : <Button label="Show the answer" variant="secondary" onPress={() => setShown(true)} />}
      </View>
    </Card>
  );
}

function AddCard({ done }: { done: () => void }) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [skill, setSkill] = useState<SkillSlug | null>(null);
  const { error, busy, run } = useAction();
  return (
    <Card>
      <View style={styles.gap}>
        <TextField label="Question" value={front} onChangeText={setFront} multiline maxLength={500} />
        <TextField label="Answer" value={back} onChangeText={setBack} multiline maxLength={2000} />
        <Choice label="Skill (optional)" options={SKILL_SLUGS.map((s) => [s, SKILL_NAME[s]] as const)} value={skill} onChange={(s) => setSkill(s === skill ? null : s)} />
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <View style={styles.row}>
          <Button label="Close" variant="secondary" onPress={done} style={styles.flex} />
          <Button label="Save card" loading={busy} disabled={!front.trim() || !back.trim()} onPress={() => void run(() => addCard(front, back, skill), () => { setFront(''); setBack(''); })} style={styles.flex} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 } });
