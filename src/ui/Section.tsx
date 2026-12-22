import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './icons';
import { colors, spacing } from './theme';

interface SectionProps {
  title: string;
  /** Short fact on the right, e.g. "2 of 3". */
  note?: string;
  /** Makes the whole heading tappable. Say where it goes. */
  onPress?: () => void;
  hint?: string;
  children?: ReactNode;
}

/** A titled part of a screen, separated by a rule instead of a box. */
export function Section({ title, note, onPress, hint, children }: SectionProps) {
  const head = (
    <>
      <AppText variant="heading" accessibilityRole={onPress ? undefined : 'header'} style={styles.title}>{title}</AppText>
      {note ? <AppText variant="label" tone="secondary">{note}</AppText> : null}
      {onPress ? <Icon name="next" size={16} color={colors.textSecondary} /> : null}
    </>
  );
  return (
    <View style={styles.section}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={note ? `${title}, ${note}` : title} accessibilityHint={hint} style={({ pressed }) => [styles.head, pressed && styles.pressed]}>{head}</Pressable>
      ) : (
        <View style={styles.head}>{head}</View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.sm, gap: spacing.md },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  pressed: { opacity: 0.6 },
});
