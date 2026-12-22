import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppText } from './AppText';
import { colors, spacing } from './theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const HEIGHT = 180;
const PAD = 14;
const GRID = colors.line;

/** Touch or drag anywhere on the plot to read the nearest value. */
function useTouch(count: number, indexAt: (x: number) => number) {
  const [picked, setPicked] = useState<number | null>(null);
  const read = (e: GestureResponderEvent) => {
    if (count) setPicked(Math.min(count - 1, Math.max(0, indexAt(e.nativeEvent.locationX))));
  };
  return {
    picked: picked !== null && picked < count ? picked : null,
    handlers: { onStartShouldSetResponder: () => true, onResponderGrant: read, onResponderMove: read, onResponderTerminationRequest: () => true },
  };
}

export interface TrendPoint {
  /** Position on the time axis, in days. */
  x: number;
  y: number;
  label: string;
}

/** One line over time. The axis covers the data, not zero, because small changes matter here; both ends are labelled. */
export function TrendChart({ points, format, target, summary }: { points: TrendPoint[]; format: (y: number) => string; target?: { y: number; label: string } | null; summary: string }) {
  const [width, setWidth] = useState(0);
  const ys = points.map((p) => p.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const margin = Math.max((max - min) * 0.15, 0.5);
  const [lo, hi] = [min - margin, max + margin];
  const x0 = points[0]?.x ?? 0;
  const span = Math.max(1, (points[points.length - 1]?.x ?? 0) - x0);
  const px = (x: number) => PAD + ((x - x0) / span) * (width - 2 * PAD);
  const py = (y: number) => PAD + (1 - (y - lo) / (hi - lo)) * (HEIGHT - 2 * PAD);
  const at = points.map((p) => [px(p.x), py(p.y)] as const);
  const { picked, handlers } = useTouch(points.length, (x) => at.reduce((best, [cx], i) => (Math.abs(cx - x) < Math.abs(at[best]![0] - x) ? i : best), 0));
  const line = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const length = at.reduce((t, [x, y], i) => (i ? t + Math.hypot(x - at[i - 1]![0], y - at[i - 1]![1]) : 0), 0) + 1;
  const draw = useSharedValue(0);
  useEffect(() => {
    if (width) draw.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [draw, width]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.get()) }));
  const shown = picked ?? points.length - 1;
  const p = points[shown];
  // A far-away target would flatten the line, so it is drawn only when it is in range.
  const showTarget = !!target && target.y > lo && target.y < hi;

  return (
    <View style={styles.gap}>
      <View style={styles.readout}>
        <AppText variant="title">{p ? format(p.y) : ''}</AppText>
        <AppText variant="caption" tone="secondary">{p?.label}</AppText>
      </View>
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={summary} {...handlers}>
        {width > 0 && at.length > 0 ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            {[max, (min + max) / 2, min].map((y, i) => <Line key={i} x1={0} x2={width} y1={py(y)} y2={py(y)} stroke={GRID} strokeWidth={1} />)}
            {showTarget ? <Line x1={0} x2={width} y1={py(target.y)} y2={py(target.y)} stroke={colors.textSecondary} strokeWidth={1} strokeDasharray="4 5" /> : null}
            {picked !== null ? <Line x1={at[shown]![0]} x2={at[shown]![0]} y1={0} y2={HEIGHT} stroke={colors.lineStrong} strokeWidth={1} /> : null}
            <AnimatedPath d={line} stroke={colors.textPrimary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={length} animatedProps={animated} />
            <Circle cx={at[shown]![0]} cy={at[shown]![1]} r={5} fill={colors.accent} stroke={colors.background} strokeWidth={2} />
          </Svg>
        ) : null}
      </View>
      <View style={styles.readout}>
        <AppText variant="caption" tone="muted">{points[0]?.label}</AppText>
        <AppText variant="caption" tone="muted">{min === max ? format(min) : `${format(min)} to ${format(max)}`}</AppText>
        <AppText variant="caption" tone="muted">{points[points.length - 1]?.label}</AppText>
      </View>
      {target ? <AppText variant="caption" tone="secondary">{showTarget ? `Dashed line: ${target.label}` : `${target.label} is outside this chart.`}</AppText> : null}
    </View>
  );
}

/** A line without axes, beside the number it explains. White line, lime end: that is now. */
export function Sparkline({ values, height = 56, summary }: { values: number[]; height?: number; summary: string }) {
  const [width, setWidth] = useState(0);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const at = values.map((v, i) => [6 + (i / Math.max(1, values.length - 1)) * (width - 12), max === min ? height / 2 : 6 + (1 - (v - min) / (max - min)) * (height - 12)] as const);
  const end = at[at.length - 1];
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={summary}>
      {width > 0 && end ? (
        <Svg width={width} height={height}>
          <Path d={at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} stroke={colors.textPrimary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={end[0]} cy={end[1]} r={4.5} fill={colors.accent} stroke={colors.background} strokeWidth={2} />
        </Svg>
      ) : null}
    </View>
  );
}

export interface Bar {
  /** null = no data for this slot. Shown as a gap, not as zero. */
  y: number | null;
  label: string;
  short: string;
}
/** Daily totals from zero, with the goal as a line. */
export function BarChart({ bars, goal, format, summary }: { bars: Bar[]; goal: number; format: (y: number) => string; summary: string }) {
  const [width, setWidth] = useState(0);
  const max = useMemo(() => Math.max(goal, ...bars.map((b) => b.y ?? 0)) * 1.08, [bars, goal]);
  const slot = width / Math.max(1, bars.length);
  const { picked, handlers } = useTouch(bars.length, (x) => Math.floor(x / slot));
  const shown = picked ?? bars.length - 1;
  const b = bars[shown];
  const base = HEIGHT - 2;
  const h = (y: number) => (y / max) * (HEIGHT - PAD);
  const w = Math.min(26, slot - 4);
  return (
    <View style={styles.gap}>
      <View style={styles.readout}>
        <AppText variant="title">{b ? (b.y === null ? 'No data' : format(b.y)) : ''}</AppText>
        <AppText variant="caption" tone="secondary">{b?.label}</AppText>
      </View>
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={summary} {...handlers}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <Line x1={0} x2={width} y1={base} y2={base} stroke={GRID} strokeWidth={1} />
            {bars.map((bar, i) => {
              if (!bar.y) return null;
              const height = Math.max(2, h(bar.y));
              return <Rect key={bar.label} x={i * slot + (slot - w) / 2} y={base - height} width={w} height={height} rx={Math.min(2, height / 2)} fill={bar.y >= goal ? colors.accent : colors.textPrimary} opacity={i === shown ? 1 : 0.55} />;
            })}
            <Line x1={0} x2={width} y1={base - h(goal)} y2={base - h(goal)} stroke={colors.textSecondary} strokeWidth={1} strokeDasharray="4 5" />
          </Svg>
        ) : null}
      </View>
      <View style={styles.labels}>{bars.map((bar) => <AppText key={bar.label} variant="caption" tone="muted" align="center" style={styles.flex} numberOfLines={1}>{bar.short}</AppText>)}</View>
      <AppText variant="caption" tone="secondary">Dashed line: goal of {format(goal)}. Lime: goal reached.</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.sm },
  readout: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  plot: { height: HEIGHT },
  labels: { flexDirection: 'row' },
  flex: { flex: 1 },
});
