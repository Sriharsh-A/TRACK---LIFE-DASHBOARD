import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, colors, radius, spacing } from '@/ui';
import type { Exercise } from '../domain/exercises';
import { instructionsFor } from '../domain/guides';

/** Looks only. Something around it must be tappable: HowToButton, or a Row with onPress. */
export function HowToPill() {
  return (
    <View style={styles.pill}>
      <AppText variant="label" tone="electric">How to</AppText>
    </View>
  );
}

export function HowToButton({ exercise, onPress }: { exercise: Exercise; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={spacing.sm} accessibilityRole="button" accessibilityLabel={`How to do ${exercise.name}`} style={({ pressed }) => pressed && styles.pressed}>
      <HowToPill />
    </Pressable>
  );
}

/** Everything about one exercise. Pass it to Screen's `overlay`, so the screen below stays as it is. */
export function HowToSheet({ exercise, note, onClose }: { exercise: Exercise; /** Today's advice, e.g. which weight. */ note?: string | null; onClose: () => void }) {
  const info = instructionsFor(exercise);
  return (
    <BottomSheet eyebrow="HOW TO" title={info.name} onClose={onClose}>
      {note ? <AppText variant="label" tone="electric">{note}</AppText> : null}
      <Section title="Target muscles"><Tags items={info.muscles} /></Section>
      <Section title="Equipment"><Tags items={info.equipment} /></Section>
      <Section title="Starting position"><AppText tone="secondary">{info.start}</AppText></Section>
      <Section title="Step by step">
        {info.steps.map((s, i) => (
          <View key={s} style={styles.line}>
            <View style={styles.number}><AppText variant="label" tone="electric">{i + 1}</AppText></View>
            <AppText style={styles.flex}>{s}</AppText>
          </View>
        ))}
      </Section>
      <Section title="Breathing"><AppText tone="secondary">{info.breathing}</AppText></Section>
      <Section title="Common mistakes"><Bullets items={info.mistakes} color={colors.warning} /></Section>
      <Section title="Safety"><Bullets items={info.safety} color={colors.success} /></Section>
    </BottomSheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">{title}</AppText>
      {children}
    </View>
  );
}

function Tags({ items }: { items: string[] }) {
  return (
    <View style={styles.tags}>
      {items.map((t) => <View key={t} style={styles.tag}><AppText variant="label">{t}</AppText></View>)}
    </View>
  );
}

function Bullets({ items, color }: { items: string[]; color: string }) {
  return items.map((t) => (
    <View key={t} style={styles.line}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText tone="secondary" style={styles.flex}>{t}</AppText>
    </View>
  ));
}

const styles = StyleSheet.create({
  pill: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(86, 180, 255, 0.35)', backgroundColor: 'rgba(40, 123, 255, 0.14)' },
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.glassFillTop, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassHighlight },
  line: { flexDirection: 'row', gap: spacing.md },
  number: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(40, 123, 255, 0.18)' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
});
