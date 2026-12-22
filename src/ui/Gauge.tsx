import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { clamp, useProgress } from './useProgress';
import { colors, gradients, radius } from './theme';

const GAP = 7;
const TICK = 2;

/**
 * TRACK's signature: progress as the marks on a stopwatch.
 * `progress` null = no data. Only the empty marks are shown, never a guess.
 */
export function Gauge({ progress, label, height = 36, color = colors.accent, track = colors.track }: { progress: number | null; label: string; height?: number; color?: string; track?: string }) {
  const [width, setWidth] = useState(0);
  // End exactly on a mark, whatever the screen width.
  const count = Math.max(2, Math.floor((width - TICK) / GAP) + 1);
  const step = (width - TICK) / (count - 1);
  const marks = Array.from({ length: count }, (_, i) => `M${(i * step + TICK / 2).toFixed(2)} 0V${height}`).join('');
  const p = useProgress(progress ?? 0);
  const fill = useAnimatedStyle(() => ({ width: Math.max(0, p.get() * width) }));
  const drawing = (stroke: string) => <Svg width={width} height={height}><Path d={marks} stroke={stroke} strokeWidth={TICK} /></Svg>;
  return (
    <View
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={progress === null ? { text: 'No data' } : { min: 0, max: 100, now: Math.round(clamp(progress) * 100) }}
    >
      {width > 0 ? (
        <>
          {drawing(track)}
          {progress ? (
            <Animated.View style={[styles.fill, fill]}>
              {color === colors.accent ? <LinearGradient colors={gradients.glow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /> : null}
              {drawing(color)}
            </Animated.View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** One block per set, grouped by exercise. Lime = logged, white = the one you are doing now. */
export function SetTrack({ groups, label }: { groups: { key: string; total: number; done: number; active: boolean }[]; label: string }) {
  const total = groups.reduce((t, g) => t + g.total, 0);
  const done = groups.reduce((t, g) => t + Math.min(g.done, g.total), 0);
  return (
    <View style={styles.sets} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: done }}>
      {groups.map((g) => (
        <View key={g.key} style={[styles.group, { flex: g.total }]}>
          {Array.from({ length: g.total }, (_, i) => (
            <View key={i} style={[styles.set, i < g.done ? styles.logged : g.active && i === g.done ? styles.now : null]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  sets: { flexDirection: 'row', gap: 8 },
  group: { flexDirection: 'row', gap: 2 },
  set: { flex: 1, height: 8, borderRadius: radius.xs, backgroundColor: colors.track },
  logged: { backgroundColor: colors.accent },
  now: { backgroundColor: colors.textPrimary },
});
