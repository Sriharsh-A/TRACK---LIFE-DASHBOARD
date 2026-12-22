import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import { AppText } from './AppText';
import { colors, radius, spacing } from './theme';
import { clamp, useProgress } from './useProgress';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** `progress` null = no data: the empty track is shown, never a guessed value. */
export function ProgressRing({ progress, size = 132, stroke = 8, label, children }: { progress: number | null; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const p = useProgress(progress ?? 0);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.get()) }));
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={progress === null ? { text: 'No data' } : { min: 0, max: 100, now: Math.round(clamp(progress) * 100) }}
    >
      <Svg width={size} height={size} style={styles.turn}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={colors.accent} strokeWidth={stroke} fill="none" strokeDasharray={length} opacity={clamp(progress ?? 0) > 0 ? 1 : 0} strokeDashoffset={length * (1 - clamp(progress ?? 0))} animatedProps={animated} />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

export function ProgressBar({ progress, label }: { progress: number; label: string }) {
  const p = useProgress(progress);
  const fill = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  return (
    <View style={styles.track} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(clamp(progress) * 100) }}>
      <Animated.View style={[styles.fill, fill]} />
    </View>
  );
}

/** A number with its label. Pass null when there is no data: shows a dash, never zero. */
export function Stat({ label, value, unit, note }: { label: string; value: string | null; unit?: string; note?: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="label" tone="secondary">{label}</AppText>
      <View style={styles.statRow}>
        <AppText variant="metric" tone={value === null ? 'muted' : 'primary'} numberOfLines={1} adjustsFontSizeToFit style={styles.value}>{value ?? '–'}</AppText>
        {value !== null && unit ? <AppText variant="label" tone="secondary" style={styles.unit}>{unit}</AppText> : null}
      </View>
      {note ? <AppText variant="caption" tone="secondary">{note}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  turn: { transform: [{ rotate: '-90deg' }] },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, borderRadius: radius.xs, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.accent },
  stat: { flex: 1, gap: 2 },
  statRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  value: { flexShrink: 1, fontSize: 34, lineHeight: 40, letterSpacing: -1.2 },
  unit: { marginBottom: 5 },
});
