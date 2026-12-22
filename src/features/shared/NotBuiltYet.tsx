import { StyleSheet, View } from 'react-native';
import { AppText, Card, spacing } from '@/ui';

/**
 * Shown on tabs whose module is not built yet. States plainly what is coming and
 * when. It deliberately has no buttons, so nothing pretends to work.
 */
export function NotBuiltYet({ phase, items }: { phase: number; items: string[] }) {
  return (
    <Card>
      <AppText variant="label" tone="accent">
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
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.xs, marginBottom: spacing.md },
  list: { gap: spacing.xs },
});
