import { useEffect, type ReactNode } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { AppText } from './AppText';
import { IconButton } from './controls';
import { colors, gradients, motion, radius, spacing } from './theme';

interface BottomSheetProps {
  eyebrow?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Panel that slides up over a screen. Pass it to Screen's `overlay`.
 * Not a React Native Modal on purpose: that is a separate Android window, which the
 * app lock, the background cover and the screenshot rules would not reach.
 */
export function BottomSheet({ eyebrow, title, onClose, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);

  useEffect(() => {
    Keyboard.dismiss();
    y.set(withTiming(0, { duration: motion.normal }));
  }, [y]);

  const close = () => {
    y.set(
      withTiming(height, { duration: motion.normal }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(onClose);
      }),
    );
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  // Only the top of the sheet drags, so it never competes with scrolling the text.
  const drag = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      y.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > 120 || e.velocityY > 800) {
        y.set(
          withTiming(height, { duration: motion.fast }, (finished) => {
            'worklet';
            if (finished) scheduleOnRN(onClose);
          }),
        );
      } else {
        y.set(withTiming(0, { duration: motion.fast }));
      }
    },
  });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const scrim = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, y.get() / height) }));

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Animated.View style={[styles.scrim, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View style={[styles.panel, { maxHeight: height - insets.top - spacing.xxl }, panel]}>
        <LinearGradient colors={[colors.surfaceRaised, colors.surface]} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={gradients.chromeEdge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.edge} />
        <GestureDetector gesture={drag}>
          <View collapsable={false} style={styles.top}>
            <View style={styles.grabber} />
            <View style={styles.header}>
              <View style={styles.titles}>
                {eyebrow ? <AppText variant="label" tone="electric">{eyebrow}</AppText> : null}
                <AppText variant="title" accessibilityRole="header">{title}</AppText>
              </View>
              <IconButton icon="close" label="Close" onPress={close} />
            </View>
          </View>
        </GestureDetector>
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(2, 4, 8, 0.72)' },
  panel: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: colors.glassHighlight,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  edge: { position: 'absolute', top: 0, left: spacing.xl, right: spacing.xl, height: 1 },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.glassBorder },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.glassHighlight, marginBottom: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  titles: { flex: 1, gap: spacing.xs },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.xl },
});
