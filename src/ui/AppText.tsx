import { Text, type TextProps } from 'react-native';
import { colors, maxFontScale, type, type TypeVariant } from './theme';

export type Tone = 'primary' | 'secondary' | 'muted' | 'accent' | 'ink' | 'danger' | 'success' | 'warning';

const toneColor: Record<Tone, string> = {
  primary: colors.textPrimary,
  secondary: colors.textSecondary,
  muted: colors.textMuted,
  accent: colors.accent,
  ink: colors.ink,
  danger: colors.danger,
  success: colors.success,
  warning: colors.warning,
};

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: Tone;
  align?: 'left' | 'center' | 'right';
}

export function AppText({ variant = 'body', tone = 'primary', align, style, ...rest }: AppTextProps) {
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale[variant] ?? 1.4}
      {...rest}
      style={[type[variant], { color: toneColor[tone] }, align ? { textAlign: align } : null, style]}
    />
  );
}
