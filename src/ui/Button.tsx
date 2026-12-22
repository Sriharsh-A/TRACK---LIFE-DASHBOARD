import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated from 'react-native-reanimated';
import { AppText, type Tone } from './AppText';
import { colors, radius, shadows, spacing } from './theme';
import { usePress } from './usePress';

/**
 * primary: the one thing this screen is for. Lime, once per view.
 * secondary: useful, not the point. ghost: a way out. danger: removes something.
 */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'normal' | 'large';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const tone: Record<Variant, Tone> = { primary: 'ink', secondary: 'primary', ghost: 'secondary', danger: 'danger' };

export function Button({ label, onPress, variant = 'primary', size = 'normal', loading, disabled, style, accessibilityHint }: ButtonProps) {
  const inactive = disabled || loading;
  const press = usePress();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      {...press.handlers}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={style}
    >
      <Animated.View style={[styles.base, size === 'large' && styles.large, styles[variant], disabled && variant !== 'ghost' && styles.off, press.style]}>
        {loading ? (
          <ActivityIndicator color={variant === 'primary' ? colors.ink : colors.textPrimary} />
        ) : (
          <AppText variant={size === 'large' ? 'heading' : 'bodyStrong'} tone={disabled ? 'secondary' : tone[variant]} align="center">{label}</AppText>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 54, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 64 },
  primary: { backgroundColor: colors.accent, boxShadow: shadows.action },
  secondary: { backgroundColor: colors.raised, boxShadow: shadows.raised },
  ghost: {},
  danger: { borderWidth: 1, borderColor: colors.lineStrong },
  off: { backgroundColor: colors.surface, boxShadow: 'none' },
});
