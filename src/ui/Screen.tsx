import type { ReactNode } from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './AppText';
import { Background } from './Background';
import { IconButton } from './controls';
import { contentBottomPadding } from './tabBarLayout';
import { colors, spacing } from './theme';

interface ScreenProps {
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  /** Reserve space for the floating tab bar (true on tab screens). */
  withTabBar?: boolean;
  /** Show a back button and leave out the tab bar space. */
  back?: boolean;
  /** Fixed below the scrolling content, e.g. the main action. */
  footer?: ReactNode;
  /** Drawn over the whole screen, e.g. a BottomSheet. The content below stays mounted. */
  overlay?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({ title, eyebrow, children, back = false, withTabBar = !back, footer, overlay, refreshing, onRefresh }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottom = footer ? spacing.xl : contentBottomPadding(insets.bottom, withTabBar);
  const scroll = (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg, paddingBottom: bottom }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={colors.electric}
            colors={[colors.electric]}
            progressBackgroundColor={colors.surface}
          />
        ) : undefined
      }
    >
      {back ? (
        <IconButton icon="back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/fitness'))} style={styles.back} />
      ) : null}
      {title ? (
        <View style={styles.header}>
          {eyebrow ? (
            <AppText variant="label" tone="electric">
              {eyebrow}
            </AppText>
          ) : null}
          <AppText variant="display" accessibilityRole="header">
            {title}
          </AppText>
        </View>
      ) : null}
      <View style={styles.body}>{children}</View>
    </ScrollView>
  );
  if (withTabBar) return scroll; // overlays belong on screens without the tab bar
  // Edge-to-edge Android does not shrink the window for the keyboard, so make room here.
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      {/* Pushed on top of other screens, so it must not be see-through. */}
      <Background />
      {/* One wrapper, always there: adding it with the overlay would remount the screen and lose what you typed. */}
      <View style={styles.flex} importantForAccessibility={overlay ? 'no-hide-descendants' : 'auto'}>
        {scroll}
        {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>{footer}</View> : null}
      </View>
      {overlay}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg },
  back: { marginLeft: -spacing.sm, marginBottom: spacing.sm },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.glassBorder, backgroundColor: colors.background },
  header: { gap: spacing.xs, marginBottom: spacing.xl },
  body: { gap: spacing.lg },
});
