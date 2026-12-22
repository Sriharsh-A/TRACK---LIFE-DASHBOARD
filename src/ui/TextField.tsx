import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { AppText } from './AppText';
import { colors, radius, spacing, type } from './theme';

interface TextFieldProps extends TextInputProps {
  label: string;
  ref?: Ref<TextInputInstance>;
  error?: string | null;
}

export function TextField({ label, error, style, onFocus, onBlur, ref, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <AppText variant="label" tone="secondary">
        {label}
      </AppText>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        accessibilityLabel={label}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused && styles.focused, !!error && styles.errored, style]}
      />
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  input: {
    ...type.body,
    color: colors.textPrimary,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.inputFill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  focused: { borderColor: colors.textPrimary },
  errored: { borderColor: colors.danger },
});
