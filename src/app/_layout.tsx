import { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { AppText, Background, Card, colors, spacing } from '@/ui';
import { queryClient } from '@/data/queryClient';
import { DatabaseProblem } from '@/features/settings/DatabaseProblem';
import { useScreenPrivacy } from '@/features/settings/useScreenPrivacy';
import { setCaptureBlocked } from '@/integrations/screenPrivacy';
import { accessFor } from '@/stores/access';
import { flushRevocations, isSessionFresh, useAuth } from '@/stores/authStore';
import { useDb } from '@/stores/dbStore';
import { useLock } from '@/stores/lockStore';
import { useSync } from '@/stores/syncStore';

void SplashScreen.preventAutoHideAsync();

/** No navigator may ever flash its default light background. */
const navigationTheme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: 'transparent' } };

// Private from before the first screen is drawn. useScreenPrivacy relaxes it once it knows what is on display.
setCaptureBlocked(true);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold });
  const status = useAuth((s) => s.status);
  const configProblem = useAuth((s) => s.configProblem);
  const verified = useAuth((s) => s.verified);
  const locked = useLock((s) => s.locked);
  const covered = useLock((s) => s.covered);
  const dbProblem = useDb((s) => s.problem);

  useEffect(() => {
    useLock.getState().hydrate();
    return useAuth.getState().init();
  }, []);

  // Re-lock after time in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const lock = useLock.getState();
      if (state === 'background') lock.onBackground(Date.now());
      if (state === 'active') {
        lock.onForeground(Date.now(), !isSessionFresh(useAuth.getState().session));
        void useSync.getState().syncNow();
        flushRevocations();
      }
    });
    return () => sub.remove();
  }, []);

  // Start background sync only while signed in.
  useEffect(() => {
    if (status !== 'signed-in') return;
    void useDb.getState().check();
    return useSync.getState().start();
  }, [status]);

  // Resume uploads as soon as the server has confirmed the session again.
  useEffect(() => {
    if (verified) void useSync.getState().syncNow();
  }, [verified]);

  // Data fetched while signed in must not stay in memory after sign-out.
  useEffect(() => {
    if (status === 'signed-out') queryClient.clear();
  }, [status]);

  const access = accessFor(status, locked);
  useScreenPrivacy(access);
  const ready = fontsLoaded && access !== 'resolving';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <Background />
          {access === 'misconfigured' ? (
            <ConfigProblem message={configProblem ?? 'Configuration error.'} />
          ) : access === 'app' && dbProblem ? (
            <DatabaseProblem />
          ) : (
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}>
              <Stack.Protected guard={access === 'sign-in'}>
                <Stack.Screen name="sign-in" />
              </Stack.Protected>
              <Stack.Protected guard={access === 'unlock'}>
                <Stack.Screen name="unlock" />
              </Stack.Protected>
              <Stack.Protected guard={access === 'app'}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="fit" />
                <Stack.Screen name="work" />
              </Stack.Protected>
            </Stack>
          )}
          {/* On top of everything while TRACK is not in front, until the lock decision on return. */}
          {covered ? (
            <View style={styles.cover}>
              <Background />
            </View>
          ) : null}
        </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ConfigProblem({ message }: { message: string }) {
  return (
    <View style={styles.center}>
      <Card>
        <AppText variant="heading">Setup needed</AppText>
        <AppText tone="secondary" style={{ marginTop: spacing.sm }}>
          {message}
        </AppText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, zIndex: 100, elevation: 100 },
  center: { flex: 1, justifyContent: 'center', padding: spacing.lg },
});
