import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Icon, ProgressBar, Row, Screen, colors, radius, spacing } from '@/ui';
import { confirm, goBack, useAction } from '@/features/career/actions';
import { WithCareer } from '@/features/career/components/parts';
import { moduleBySlug, SKILL_NAME, SKILL_SLUGS, type Question, type SkillSlug } from '@/features/career/domain/curriculum';
import { passed, shuffled } from '@/features/career/domain/progress';
import { placementQuestions, reviewQuestions } from '@/features/career/domain/tasks';
import { saveTest } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

type Kind = 'check' | 'review' | 'placement';
interface Item { module: string; question: Question }

export default function QuizScreen() {
  const p = useLocalSearchParams<{ kind?: Kind; module?: string; modules?: string; skill?: string }>();
  return <WithCareer title="Check">{(c) => <Start c={c} p={p} />}</WithCareer>;
}

function Start({ c, p }: { c: Career; p: { kind?: Kind; module?: string; modules?: string; skill?: string } }) {
  // Chosen once: saving the result must not change the questions on the screen.
  const [quiz] = useState(() => {
    const kind: Kind = p.kind ?? 'check';
    const tried = c.data.assessments.length;
    const seed = `${c.today}${tried}`;
    const skill = SKILL_SLUGS.find((s) => s === p.skill);
    if (kind === 'placement') return skill ? { kind, skill, items: placementQuestions(skill, seed) as Item[] } : null;
    const slugs = (p.modules?.split(',') ?? [p.module ?? '']).filter((s) => moduleBySlug.has(s));
    if (!slugs.length) return null;
    // A single module gets all of its questions, a mixed review two for each.
    return { kind, skill: moduleBySlug.get(slugs[0]!)!.skill, items: reviewQuestions(slugs, seed, slugs.length === 1 ? 9 : 2) as Item[] };
  });
  if (!quiz) return <Screen back home="/career" title="Check"><AppText tone="secondary">There is nothing to check here.</AppText></Screen>;
  return <Quiz {...quiz} />;
}

/** Two right answers for a module in a skill test mean that you know it. */
const known = (items: Item[], right: boolean[]) => [...new Set(items.map((i) => i.module))].filter((m) => items.every((i, n) => i.module !== m || right[n]));

function Quiz({ kind, skill, items }: { kind: Kind; skill: SkillSlug; items: Item[] }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState<boolean[]>([]);
  const [saved, setSaved] = useState(false);
  const [started] = useState(() => Date.now());
  const { error, busy, run } = useAction();
  const item = items[Math.min(at, items.length - 1)]!;
  const options = useMemo(() => shuffled(item.question.options, `${started}${at}`), [item, at, started]);
  const title = kind === 'placement' ? `${SKILL_NAME[skill]} skill test` : kind === 'review' ? 'Review' : moduleBySlug.get(items[0]!.module)!.title;
  const leave = () => (right.length && !saved ? confirm('Leave now?', 'Your answers so far are not saved.', 'Leave', goBack) : goBack());

  const answer = (o: string) => {
    if (picked) return;
    setPicked(o);
    setRight([...right, o === item.question.options[0]]);
  };
  const save = (list: boolean[]) => {
    const answers = kind === 'placement'
      ? [...new Set(items.map((i) => i.module))].map((module) => ({ module, right: known(items, list).includes(module) }))
      : items.map((i, n) => ({ module: i.module, right: list[n]! }));
    return run(() => saveTest({ kind, skill, answers, minutes: Math.min(60, Math.round((Date.now() - started) / 60_000)) }), () => setSaved(true));
  };
  const next = () => {
    if (at === items.length - 1) return void save(right);
    setAt(at + 1);
    setPicked(null);
  };

  if (saved) return <Result kind={kind} items={items} right={right} title={title} />;
  const ok = picked === item.question.options[0];
  return (
    <Screen
      withTabBar={false} back={false}
      top={<View style={styles.top}><View style={styles.flex}><ProgressBar progress={right.length / items.length} label={`Question ${at + 1} of ${items.length}`} /></View><AppText variant="number" tone="secondary">{at + 1} / {items.length}</AppText><Button label="Leave" variant="ghost" onPress={leave} /></View>}
      footer={picked ? (
        <>
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button size="large" label={at === items.length - 1 ? 'See the result' : 'Next question'} loading={busy} onPress={next} />
        </>
      ) : kind === 'placement' ? <Button label="I do not know" variant="secondary" onPress={() => answer('')} /> : undefined}
    >
      <View style={styles.gap}>
        <AppText variant="label" tone="secondary">{title}</AppText>
        <AppText variant="title" accessibilityRole="header">{item.question.ask}</AppText>
      </View>
      <View style={styles.gap}>
        {options.map((o) => {
          const correct = !!picked && o === item.question.options[0];
          const wrong = picked === o && !correct;
          return (
            <Pressable key={o} onPress={() => answer(o)} disabled={!!picked} accessibilityRole="button" accessibilityLabel={`${o}${correct ? ', right answer' : wrong ? ', your answer, wrong' : ''}`} style={({ pressed }) => [styles.option, correct && styles.correct, wrong && styles.wrong, pressed && styles.pressed]}>
              <AppText style={styles.flex} tone={picked && !correct && !wrong ? 'secondary' : 'primary'}>{o}</AppText>
              {correct ? <Icon name="check" size={20} color={colors.accent} strokeWidth={2.5} /> : wrong ? <Icon name="close" size={20} color={colors.danger} /> : null}
            </Pressable>
          );
        })}
      </View>
      {picked !== null ? (
        <View style={styles.gap} accessibilityLiveRegion="polite">
          <AppText variant="heading">{ok ? 'Right.' : picked ? 'Not quite.' : 'Here is why.'}</AppText>
          <AppText tone="secondary">{item.question.why}</AppText>
        </View>
      ) : null}
    </Screen>
  );
}

function Result({ kind, items, right, title }: { kind: Kind; items: Item[]; right: boolean[]; title: string }) {
  const modules = [...new Set(items.map((i) => i.module))];
  const of = (m: string) => {
    const list = items.map((i, n) => (i.module === m ? right[n]! : null)).filter((x) => x !== null);
    return { score: list.filter(Boolean).length, max_score: list.length };
  };
  const score = right.filter(Boolean).length;
  const good = kind === 'placement' ? known(items, right) : modules.filter((m) => passed(of(m)));
  const single = modules.length === 1 && kind !== 'placement';
  const text = kind === 'placement'
    ? good.length ? `You know ${good.length} of ${modules.length} modules. Their lessons are skipped, and a short check confirms them later.` : 'No module is skipped. That is a normal start: the plan begins at the beginning.'
    : single ? (good.length ? (kind === 'review' ? 'Still there. The next review comes later than the last one.' : 'Passed. A short review follows in a few days, so it stays.') : 'Not yet. The weak points come back in your plan, then you check again.')
      : `${good.length} of ${modules.length} topics are still there. The others come back sooner.`;
  return (
    <Screen withTabBar={false} back={false} footer={<Button size="large" label="Done" onPress={goBack} />}>
      <View style={styles.result}>
        <AppText variant="label" tone="secondary">{title}</AppText>
        <AppText variant="hero" tone={good.length ? 'accent' : 'primary'}>{score}<AppText variant="title" tone="secondary"> of {right.length}</AppText></AppText>
        <AppText tone="secondary">{text}</AppText>
      </View>
      {single ? null : <View>{modules.map((m, i) => {
        const s = of(m);
        return <Row key={m} label={moduleBySlug.get(m)!.title} value={`${s.score} of ${s.max_score}`} detail={good.includes(m) ? (kind === 'placement' ? 'Lesson skipped' : 'Kept') : kind === 'placement' ? 'Stays in your plan' : 'Comes back soon'} last={i === modules.length - 1} onPress={() => router.replace({ pathname: '/work/module', params: { slug: m } })} />;
      })}</View>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  option: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  correct: { borderColor: colors.accent },
  wrong: { borderColor: colors.danger },
  pressed: { opacity: 0.6 },
  result: { gap: spacing.md, paddingTop: spacing.xxxl },
});
