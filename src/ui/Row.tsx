import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { colors, spacing } from './theme';

interface RowProps {
  label: string;
  value?: string;
  detail?: string;
  /** Decoration, part of the tap area. */
  trailing?: ReactNode;
  /** A control of its own, beside the tap area so screen readers can reach it. */
  right?: ReactNode;
  last?: boolean;
  onPress?: () => void;
}

/** Label/value line used inside cards (settings, summaries). */
export function Row({ label, value, detail, trailing, right, last, onPress }: RowProps) {
  const body = (
    <>
      <View style={styles.text}>
        <AppText variant="body">{label}</AppText>
        {detail ? (
          <AppText variant="caption" tone="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {value ? <AppText variant="body" tone="secondary">{value}</AppText> : null}
    </>
  );
  return (
    <View style={[styles.row, !last && styles.divider]}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[label, detail, value].filter(Boolean).join(', ')} style={({ pressed }) => [styles.body, pressed && styles.pressed]}>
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
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.md },
  pressed: { opacity: 0.6 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.glassBorder },
  text: { flex: 1, gap: 2 },
});
