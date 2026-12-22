import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { colors, gradients, radius, shadows, spacing } from './theme';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Stagger index for the entrance fade (0 = first card). */
  index?: number;
  /** One layer higher: the thing to act on. */
  raised?: boolean;
}

/**
 * A surface that holds something to act on. For information, use Section instead:
 * a screen full of cards has no hierarchy.
 */
export function Card({ children, style, index = 0, raised = false }: CardProps) {
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(Math.min(index, 5) * 45)} style={[styles.card, raised && styles.raised, style]}>
      <LinearGradient pointerEvents="none" colors={gradients.sheen} style={styles.sheen} />
      <View style={styles.padded}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, backgroundColor: colors.surface, boxShadow: shadows.surface },
  raised: { backgroundColor: colors.raised, boxShadow: shadows.raised },
  sheen: { position: 'absolute', top: 0, left: 0, right: 0, height: 96, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  padded: { padding: spacing.lg + spacing.xs },
});
