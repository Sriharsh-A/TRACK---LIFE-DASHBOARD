import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { AppText } from './AppText';
import { Icon, type IconName } from './icons';
import { tabBarTop } from './tabBarLayout';
import { colors, gradients, motion, shadows, spacing, TAB_BAR_HEIGHT } from './theme';

const ICONS: Record<string, IconName> = { index: 'home', fitness: 'fitness', finances: 'finances', career: 'career', settings: 'settings' };
const FADE = 28;
const MARK = 28;

/** Starts in place, then slides whenever the tab changes. */
function Mark({ x }: { x: number }) {
  const at = useSharedValue(x);
  useEffect(() => {
    at.set(withTiming(x, { duration: motion.normal, easing: Easing.out(Easing.cubic) }));
  }, [at, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() }] }));
  return <Animated.View style={[styles.mark, style]} />;
}

/** Fixed to the bottom edge. One lime mark slides to where you are. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const slot = width / Math.max(1, state.routes.length);
  return (
    <View pointerEvents="box-none" style={[styles.dock, { height: tabBarTop(insets.bottom) + FADE }]}>
      <LinearGradient pointerEvents="none" colors={gradients.fade} style={styles.fade} />
      <View style={[styles.bar, { paddingBottom: insets.bottom }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? <Mark x={state.index * slot + (slot - MARK) / 2} /> : null}
        {state.routes.map((route, index) => {
          const icon = ICONS[route.name];
          if (!icon) return null;
          const focused = state.index === index;
          const label = descriptors[route.key]?.options.title ?? route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              style={styles.item}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  void Haptics.selectionAsync().catch(() => undefined);
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            >
              <Icon name={icon} size={22} color={focused ? colors.textPrimary : colors.textSecondary} />
              <AppText variant="caption" tone={focused ? 'primary' : 'secondary'} numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.label}>{label}</AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  fade: { height: FADE },
  bar: { flex: 1, flexDirection: 'row', backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.line },
  mark: { position: 'absolute', top: -1, left: 0, width: MARK, height: 3, backgroundColor: colors.accent, boxShadow: shadows.active },
  item: { flex: 1, height: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  label: { fontSize: 11, lineHeight: 14 },
});
