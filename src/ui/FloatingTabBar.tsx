import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { AppText } from './AppText';
import { Icon, type IconName } from './icons';
import { tabBarBottomOffset, tabBarTop } from './tabBarLayout';
import { colors, gradients, motion, radius, spacing, TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from './theme';

const ROUTE_META: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  fitness: { label: 'Fitness', icon: 'fitness' },
  finances: { label: 'Finances', icon: 'finances' },
  career: { label: 'Career', icon: 'career' },
  settings: { label: 'Settings', icon: 'settings' },
};

function TabItem({ focused, label, icon, onPress, onLongPress }: { focused: boolean; label: string; icon: IconName; onPress: () => void; onLongPress: () => void }) {
  const pill = useAnimatedStyle(() => ({
    opacity: withTiming(focused ? 1 : 0, { duration: motion.fast }),
    transform: [{ scale: withTiming(focused ? 1 : 0.85, { duration: motion.fast }) }],
  }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.item}
      hitSlop={4}
    >
      <Animated.View style={[styles.activePill, pill]} />
      <Icon name={icon} size={22} color={focused ? colors.electric : colors.textSecondary} />
      <AppText variant="caption" tone={focused ? 'primary' : 'secondary'} style={styles.itemLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Floating glass navigation. Uses a dense translucent fill rather than live blur:
 * on Android, blurring a navigator's own content requires wrapping every screen in
 * a BlurTargetView, which costs frames on every scroll for little visual gain here.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.dock, { height: tabBarTop(insets.bottom) + spacing.xl }]}>
      {/* Content passing behind the bar fades into the background instead of colliding with it. */}
      <LinearGradient pointerEvents="none" colors={['rgba(5,8,13,0)', colors.background]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
      <View style={[styles.bar, { bottom: tabBarBottomOffset(insets.bottom) }]}>
        <LinearGradient colors={['rgba(22,34,56,0.94)', 'rgba(10,16,28,0.96)']} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={gradients.chromeEdge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.edge} />
        {state.routes.map((route, index) => {
          const meta = ROUTE_META[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const descriptor = descriptors[route.key];
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              void Haptics.selectionAsync().catch(() => undefined);
              navigateToTab(route.key);
            }
          };
          const onLongPress = () => {
            emitter.emit({ type: 'tabLongPress', target: route.key });
          };
          return (
            <TabItem
              key={route.key}
              focused={focused}
              label={descriptor?.options.title ?? meta.label}
              icon={meta.icon}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: {
    position: 'absolute',
    left: TAB_BAR_MARGIN,
    right: TAB_BAR_MARGIN,
    height: TAB_BAR_HEIGHT,
    borderRadius: radius.xl,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassHighlight,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  edge: { position: 'absolute', top: 0, left: spacing.xl, right: spacing.xl, height: 1 },
  item: {
    flex: 1,
    height: TAB_BAR_HEIGHT - spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  activePill: {
    ...StyleSheet.absoluteFill,
    marginHorizontal: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(40, 123, 255, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(86, 180, 255, 0.35)',
  },
  itemLabel: { fontSize: 11 },
});
