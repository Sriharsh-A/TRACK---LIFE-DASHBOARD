import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AppText } from './AppText';
import { Icon, type IconName } from './icons';
import { colors, radius, spacing, type } from './theme';

const tick = () => void Haptics.selectionAsync().catch(() => undefined);

export function IconButton({ icon, label, onPress, tone = 'glass', size = 44, disabled, style }: { icon: IconName; label: string; onPress: () => void; tone?: 'glass' | 'plain'; size?: number; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.icon, { width: size, height: size, borderRadius: size / 2 }, tone === 'glass' && styles.iconGlass, pressed && styles.pressed, disabled && styles.off, style]}
    >
      <Icon name={icon} size={size * 0.48} color={tone === 'glass' ? colors.electric : colors.textSecondary} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, multi }: { label: string; selected: boolean; onPress: () => void; multi?: boolean }) {
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: selected } : { selected }}
      accessibilityLabel={label}
      hitSlop={3}
      onPress={() => {
        tick();
        onPress();
      }}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <AppText variant="label" tone={selected ? 'primary' : 'secondary'}>{label}</AppText>
    </Pressable>
  );
}

type Option<T> = readonly [value: T, label: string];
export function Choice<T extends string | number>({ label, options, value, onChange }: { label?: string; options: readonly Option<T>[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <Group label={label}>
      {options.map(([v, text]) => <Chip key={v} label={text} selected={v === value} onPress={() => onChange(v)} />)}
    </Group>
  );
}
export function MultiChoice<T extends string | number>({ label, options, value, onChange }: { label?: string; options: readonly Option<T>[]; value: readonly T[]; onChange: (v: T[]) => void }) {
  return (
    <Group label={label}>
      {options.map(([v, text]) => <Chip key={v} multi label={text} selected={value.includes(v)} onPress={() => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])} />)}
    </Group>
  );
}
function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {label ? <AppText variant="label" tone="secondary" style={styles.groupLabel}>{label}</AppText> : null}
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/** Type a number, or nudge it with one thumb. The parent owns the text, so half-typed values are never lost. */
export function NumberStepper({ label, text, onText, step, min = 0, max, move, unit }: { label: string; text: string; onText: (t: string) => void; step: number; min?: number; max: number; /** Custom next value, e.g. the next dumbbell you own. */ move?: (from: number, direction: 1 | -1) => number | null; unit?: string }) {
  const value = Number(text.replace(',', '.')) || 0;
  const nudge = (d: 1 | -1) => {
    const next = move ? (move(value, d) ?? value) : value + d * step;
    onText(String(Math.min(max, Math.max(min, Math.round(next * 100) / 100))));
  };
  return (
    <View style={styles.stepper}>
      <AppText variant="label" tone="secondary">{unit ? `${label} (${unit})` : label}</AppText>
      <View style={styles.stepRow}>
        <IconButton icon="minus" label={`Decrease ${label}`} onPress={() => nudge(-1)} disabled={value <= min} />
        <TextInput
          value={text}
          onChangeText={onText}
          keyboardType="decimal-pad"
          selectTextOnFocus
          maxLength={6}
          placeholder="–"
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.electric}
          accessibilityLabel={label}
          maxFontSizeMultiplier={1.2}
          style={styles.stepValue}
        />
        <IconButton icon="plus" label={`Increase ${label}`} onPress={() => nudge(1)} disabled={value >= max} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  iconGlass: { backgroundColor: colors.glassFillTop, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassHighlight },
  pressed: { opacity: 0.7, transform: [{ scale: 0.95 }] },
  off: { opacity: 0.35 },
  chip: { minHeight: 42, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.inputFill, borderWidth: 1, borderColor: colors.glassBorder },
  chipOn: { backgroundColor: 'rgba(40, 123, 255, 0.22)', borderColor: 'rgba(86, 180, 255, 0.65)' },
  group: { gap: spacing.sm },
  groupLabel: { marginLeft: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: { alignSelf: 'stretch', alignItems: 'center', gap: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'stretch' },
  stepValue: { ...type.title, lineHeight: undefined, flex: 1, minWidth: 0, minHeight: 52, padding: 0, textAlign: 'center', color: colors.textPrimary },
});
