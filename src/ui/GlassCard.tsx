import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { colors, gradients, radius, spacing } from './theme';

interface GlassCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  /** Stagger index for the entrance fade (0 = first card). */
  index?: number;
  accent?: boolean;
}

/**
 * Translucent glass panel. Real blur is reserved for overlays (tab bar, sheets)
 * because Android blur is costly; cards get a layered translucent fill plus a
 * chrome highlight on the top edge, which reads as glass at a fraction of the cost.
 */
export function GlassCard({ children, style, padded = true, index = 0, accent = false }: GlassCardProps) {
  return (
    <Animated.View
      entering={FadeInDown.duration(380).delay(Math.min(index, 6) * 60)}
      style={[styles.card, accent && styles.accent, style]}
    >
      <LinearGradient colors={gradients.glass} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} />
      <LinearGradient
        colors={gradients.chromeEdge}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.highlight}
      />
      <View style={padded ? styles.padded : undefined}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    overflow: 'hidden',
    backgroundColor: 'rgba(12, 20, 34, 0.35)',
  },
  accent: {
    borderColor: 'rgba(86, 180, 255, 0.28)',
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: spacing.lg,
    right: spacing.lg,
    height: StyleSheet.hairlineWidth * 2,
  },
  padded: {
    padding: spacing.lg,
  },
});
