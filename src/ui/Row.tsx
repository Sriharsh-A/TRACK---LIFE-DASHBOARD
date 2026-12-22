import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './icons';
import { colors, spacing } from './theme';

interface RowProps {
  label: string;
  value?: string;
  detail?: string;
  /** Decoration, part of the tap area. */
  trailing?: ReactNode;
  /** A working control of its own, beside the tap area. Plain text here cannot be tapped: use `trailing`. */
  right?: ReactNode;
  last?: boolean;
  /** Spoken after the label: what a tap does. */
  hint?: string;
  onPress?: () => void;
}

/** Label/value line. A line you can tap always ends in an arrow or its own mark. */
export function Row({ label, value, detail, trailing, right, last, hint, onPress }: RowProps) {
  const body = (
    <>
      <View style={styles.text}>
        <AppText variant="body">{label}</AppText>
        {detail ? <AppText variant="caption" tone="secondary">{detail}</AppText> : null}
      </View>
      {trailing}
      {value ? <AppText variant="number" tone="secondary" style={styles.value}>{value}</AppText> : null}
      {onPress && !trailing ? <Icon name="next" size={16} color={colors.textSecondary} /> : null}
    </>
  );
  return (
    <View style={[styles.row, !last && styles.divider]}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint={hint} accessibilityLabel={[label, detail, value].filter(Boolean).join(', ')} style={({ pressed }) => [styles.body, pressed && styles.pressed]}>
          {body}
        </Pressable>
      ) : (
        <View style={styles.body}>{body}</View>
      )}
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  body: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.md },
  pressed: { opacity: 0.6 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  text: { flex: 1, gap: 2 },
  value: { flexShrink: 1, textAlign: 'right' },
});
