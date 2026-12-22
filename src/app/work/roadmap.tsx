import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Choice, Icon, ProgressBar, Row, Screen, Section, colors, spacing } from '@/ui';
import { WithCareer } from '@/features/career/components/parts';
import { useAction } from '@/features/career/actions';
import { modulesOf, SKILL_NAME, SKILL_SLUGS, type SkillSlug } from '@/features/career/domain/curriculum';
import { EVIDENCE_LABEL, STAGE_LABEL, type ModuleState } from '@/features/career/domain/progress';
import type { Priority } from '@/features/career/domain/types';
import { setPriority } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';
import { useState } from 'react';

const PRIORITIES: [Priority, string][] = [['first', 'First'], ['normal', 'As suggested'], ['later', 'Later'], ['off', 'Leave out']];

export default function RoadmapScreen() {
  return <WithCareer title="Roadmap">{(c) => <Roadmap c={c} />}</WithCareer>;
}

function Roadmap({ c }: { c: Career }) {
  const [open, setOpen] = useState<SkillSlug | null>(() => c.plan.tasks.find((t) => t.skill)?.skill ?? 'excel');
  const { error, run } = useAction();
  const core = SKILL_SLUGS.filter((s) => modulesOf(s)[0]!.tier === 'core');
  const later = SKILL_SLUGS.filter((s) => !core.includes(s));
  const part = (slug: SkillSlug) => {
    const s = c.skills.find((x) => x.slug === slug)!;
    const priority = c.data.skills.find((x) => x.slug === slug)?.priority ?? 'normal';
    const isOpen = open === slug;
    return (
      <Section key={slug} title={SKILL_NAME[slug]} note={priority === 'off' ? 'Left out' : `${s.passed} of ${s.total}`} hint={isOpen ? 'Closes the list' : 'Shows the modules'} onPress={() => setOpen(isOpen ? null : slug)}>
        <View style={styles.gap}>
          <ProgressBar progress={s.share} label={`${SKILL_NAME[slug]} modules passed`} />
          <AppText variant="caption" tone="secondary">{STAGE_LABEL[s.stage]}{s.projects ? `, ${s.projects} finished ${s.projects === 1 ? 'project' : 'projects'}` : ''}</AppText>
        </View>
        {isOpen ? (
          <View style={styles.gap}>
            <View>{modulesOf(slug).map((m, i, all) => {
              const st = c.states.get(m.slug)!;
              return <Row key={m.slug} label={m.title} detail={`${status(st)}${m.tier === 'job' && core.includes(slug) ? ' · For the job target' : ''}`} trailing={<Mark s={st} />} last={i === all.length - 1} onPress={() => router.push({ pathname: '/work/module', params: { slug: m.slug } })} />;
            })}</View>
            <Choice label="Plan this skill" options={PRIORITIES} value={priority} onChange={(p) => void run(() => setPriority(slug, p))} />
            <Button label={`Take the ${SKILL_NAME[slug]} skill test`} variant="secondary" accessibilityHint="Finds out what you can skip" onPress={() => router.push({ pathname: '/work/quiz', params: { kind: 'placement', skill: slug } })} />
          </View>
        ) : null}
      </Section>
    );
  };
  return (
    <Screen back home="/career" title="Roadmap">
      <AppText tone="secondary">Studying a topic is not the same as being able to use it. A module counts when you pass its check, and as proven when you also finished its exercise.</AppText>
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <AppText variant="label" tone="secondary">For your internship</AppText>
      {core.map(part)}
      <AppText variant="label" tone="secondary" style={styles.top}>For the job</AppText>
      {later.map(part)}
    </Screen>
  );
}

const status = (s: ModuleState) => (s.skipped ? 'Skipped' : s.weak ? 'Repeat this one' : EVIDENCE_LABEL[s.evidence]);

/** Filled = proven, tick = passed, half = begun, empty = open. */
function Mark({ s }: { s: ModuleState }) {
  const proven = s.evidence === 'proven' || s.evidence === 'kept';
  return (
    <View style={[styles.mark, proven && styles.proven, s.weak && styles.weak]}>
      {s.complete && !s.skipped ? <Icon name="check" size={16} color={proven ? colors.ink : colors.textPrimary} strokeWidth={2.5} /> : s.skipped ? <Icon name="close" size={14} color={colors.textSecondary} /> : s.learned || s.practised ? <View style={styles.begun} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  top: { marginTop: spacing.lg },
  mark: { width: 26, height: 26, borderRadius: 4, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  proven: { backgroundColor: colors.accent, borderColor: colors.accent },
  weak: { borderColor: colors.warning },
  begun: { width: 10, height: 10, backgroundColor: colors.textSecondary },
});
