import { Text, type TextProps } from 'react-native';
import { colors, type, type TypeVariant } from './theme';

type Tone = 'primary' | 'secondary' | 'muted' | 'electric' | 'chrome' | 'danger' | 'success' | 'warning';

const toneColor: Record<Tone, string> = {
  primary: colors.textPrimary,
  secondary: colors.textSecondary,
  muted: colors.textMuted,
  electric: colors.electric,
  chrome: colors.chrome,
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
      {...rest}
      maxFontSizeMultiplier={1.4}
      style={[type[variant], { color: toneColor[tone] }, align ? { textAlign: align } : null, style]}
    />
  );
}
