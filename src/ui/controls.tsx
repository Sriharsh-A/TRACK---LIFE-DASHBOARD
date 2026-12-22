import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated from 'react-native-reanimated';
import { AppText } from './AppText';
import { Icon, type IconName } from './icons';
import { colors, radius, shadows, spacing, type } from './theme';
import { usePress } from './usePress';

const tick = () => void Haptics.selectionAsync().catch(() => undefined);

export function IconButton({ icon, label, onPress, tone = 'solid', size = 48, disabled, style }: { icon: IconName; label: string; onPress: () => void; tone?: 'solid' | 'plain'; size?: number; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const press = usePress(0.06);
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
      {...press.handlers}
      style={style}
    >
      <Animated.View style={[styles.icon, { minWidth: size, height: size }, tone === 'solid' && styles.solid, disabled && styles.off, press.style]}>
        <Icon name={icon} size={22} color={tone === 'solid' ? colors.textPrimary : colors.textSecondary} />
      </Animated.View>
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
      <AppText variant="label" tone={selected ? 'ink' : 'primary'}>{label}</AppText>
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
      {label ? <AppText variant="label" tone="secondary">{label}</AppText> : null}
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/** Type a number, or nudge it with one thumb. The parent owns the text, so half-typed values are never lost. */
export function NumberStepper({ label, text, onText, step, min = 0, max, move, unit, large = false }: { label: string; text: string; onText: (t: string) => void; step: number; min?: number; max: number; /** Custom next value, e.g. the next dumbbell you own. */ move?: (from: number, direction: 1 | -1) => number | null; unit?: string; /** Fills a column, readable from arm's length. */ large?: boolean }) {
  const value = Number(text.replace(',', '.')) || 0;
  const nudge = (d: 1 | -1) => {
    const next = move ? (move(value, d) ?? value) : value + d * step;
    onText(String(Math.min(max, Math.max(min, Math.round(next * 100) / 100))));
  };
  const less = <IconButton icon="minus" label={`Decrease ${label}`} onPress={() => nudge(-1)} disabled={value <= min} size={large ? 60 : 48} style={large && styles.flex} />;
  const more = <IconButton icon="plus" label={`Increase ${label}`} onPress={() => nudge(1)} disabled={value >= max} size={large ? 60 : 48} style={large && styles.flex} />;
  // Longer numbers get smaller type, so they never run out of the column.
  const fontSize = text.length <= 3 ? 72 : text.length === 4 ? 56 : 44;
  const field = (
    <TextInput
      value={text}
      onChangeText={onText}
      keyboardType="decimal-pad"
      selectTextOnFocus
      maxLength={6}
      placeholder="–"
      placeholderTextColor={colors.textMuted}
      selectionColor={colors.accent}
      accessibilityLabel={label}
      maxFontSizeMultiplier={large ? 1 : 1.2}
      style={[styles.stepValue, large && { fontSize, letterSpacing: -fontSize * 0.045, height: 84 }]}
    />
  );
  if (large) {
    return (
      <View style={styles.column}>
        <AppText variant="label" tone="secondary" align="center">{unit ? `${label} (${unit})` : label}</AppText>
        {field}
        <View style={styles.pair}>{less}{more}</View>
      </View>
    );
  }
  return (
    <View style={styles.stepper}>
      <AppText variant="label" tone="secondary">{unit ? `${label} (${unit})` : label}</AppText>
      <View style={styles.stepRow}>
        {less}
        {field}
        {more}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: colors.raised, boxShadow: shadows.raised },
  off: { opacity: 0.35 },
  chip: { minHeight: 46, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.lineStrong },
  chipOn: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: { alignSelf: 'stretch', alignItems: 'center', gap: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'stretch' },
  flex: { flex: 1 },
  column: { flex: 1, minWidth: 0, gap: spacing.xs },
  pair: { flexDirection: 'row', gap: spacing.xs },
  stepValue: { ...type.metric, fontSize: 32, lineHeight: undefined, flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: 52, padding: 0, textAlign: 'center', color: colors.textPrimary },
});
