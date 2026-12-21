import { StyleSheet, View } from 'react-native';
import { AppText, GlassCard, spacing } from '@/ui';

/**
 * Shown on tabs whose module is not built yet. States plainly what is coming and
 * when. It deliberately has no buttons, so nothing pretends to work.
 */
export function NotBuiltYet({ phase, items }: { phase: number; items: string[] }) {
  return (
    <GlassCard>
      <AppText variant="label" tone="electric">
        PHASE {phase}
      </AppText>
      <AppText variant="heading" style={styles.title}>
        Not built yet
      </AppText>
      <View style={styles.list}>
        {items.map((item) => (
          <AppText key={item} tone="secondary">
            • {item}
          </AppText>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.xs, marginBottom: spacing.md },
  list: { gap: spacing.xs },
});
