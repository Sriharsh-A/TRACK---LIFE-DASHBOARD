import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Stop, LinearGradient as SvgGradient } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppText } from './AppText';
import { colors, gradients, radius, spacing } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

function useProgress(value: number, duration = 900) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(clamp(value), { duration, easing: Easing.out(Easing.cubic) }));
  }, [p, value, duration]);
  return p;
}

/** `progress` null = no data: the empty track is shown, never a guessed value. */
export function ProgressRing({ progress, size = 132, stroke = 11, label, children }: { progress: number | null; size?: number; stroke?: number; label: string; children?: ReactNode }) {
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
        <Defs>
          <SvgGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.primary} />
            <Stop offset="1" stopColor={colors.electric} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(201,212,226,0.10)" strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={length} opacity={clamp(progress ?? 0) > 0 ? 1 : 0} strokeDashoffset={length * (1 - clamp(progress ?? 0))} animatedProps={animated} />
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
      <Animated.View style={[styles.fill, fill]}>
        <LinearGradient colors={gradients.primary} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** A number with its label. Pass null when there is no data: shows a dash, never zero. */
export function Stat({ label, value, unit, note }: { label: string; value: string | null; unit?: string; note?: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="label" tone="secondary">{label}</AppText>
      <View style={styles.statRow}>
        <AppText variant="metric" tone={value === null ? 'muted' : 'primary'} numberOfLines={1} adjustsFontSizeToFit style={styles.shrink}>{value ?? '–'}</AppText>
        {value !== null && unit ? <AppText variant="label" tone="secondary" style={styles.unit}>{unit}</AppText> : null}
      </View>
      {note ? <AppText variant="caption" tone="muted">{note}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  turn: { transform: [{ rotate: '-90deg' }] },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: 'rgba(201,212,226,0.10)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  stat: { flex: 1, gap: 2 },
  statRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  shrink: { flexShrink: 1 },
  unit: { marginBottom: 4 },
});
