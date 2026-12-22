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
  /** The screen has a number bigger than its name, so the name steps back. */
  quiet?: boolean;
  children: ReactNode;
  /** Reserve space for the floating tab bar (true on tab screens). */
  withTabBar?: boolean;
  /** Show a back button and leave out the tab bar space. */
  back?: boolean;
  /** Where the back button goes when there is no screen to go back to. */
  home?: '/fitness' | '/career';
  /** Fixed above the scrolling content. Replaces the back button, so it must offer a way back. */
  top?: ReactNode;
  /** Fixed below the scrolling content, e.g. the main action. */
  footer?: ReactNode;
  /** Drawn over the whole screen, e.g. a BottomSheet. The content below stays mounted. */
  overlay?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({ title, eyebrow, quiet, children, top, back = false, home = '/fitness', withTabBar = !back, footer, overlay, refreshing, onRefresh }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottom = footer ? spacing.xl : contentBottomPadding(insets.bottom, withTabBar);
  const scroll = (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingTop: top ? spacing.xl : insets.top + spacing.lg, paddingBottom: bottom }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.raised}
          />
        ) : undefined
      }
    >
      {back && !top ? (
        <IconButton icon="back" tone="plain" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace(home))} style={styles.back} />
      ) : null}
      {title ? (
        <View style={styles.header}>
          {eyebrow ? (
            <AppText variant="label" tone="secondary">
              {eyebrow}
            </AppText>
          ) : null}
          <AppText variant={quiet ? 'title' : 'display'} accessibilityRole="header">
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
        {top ? <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>{top}</View> : null}
        {scroll}
        {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>{footer}</View> : null}
      </View>
      {overlay}
    </KeyboardAvoidingView>
  );
}

const GUTTER = spacing.lg + spacing.xs;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: GUTTER },
  back: { marginLeft: -spacing.md, marginBottom: spacing.sm, alignSelf: 'flex-start' },
  top: { paddingHorizontal: GUTTER, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  footer: { paddingHorizontal: GUTTER, paddingTop: spacing.md, gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
  header: { gap: spacing.xs, marginBottom: spacing.xl },
  body: { gap: spacing.xl },
});
