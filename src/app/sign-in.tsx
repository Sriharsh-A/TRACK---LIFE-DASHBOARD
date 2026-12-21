import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, GlassCard, TextField, colors, spacing } from '@/ui';
import { useAuth } from '@/stores/authStore';
import { useLock } from '@/stores/lockStore';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const signIn = useAuth((s) => s.signIn);
  const notice = useAuth((s) => s.notice);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    // A password sign-in already proves it's you; don't follow it with a fingerprint
    // prompt. Unlock first so the session event never routes through the lock screen.
    useLock.getState().unlock();
    const problem = await signIn(email, password);
    setBusy(false);
    if (problem) setError(problem);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.container, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.brand}>
          <AppText variant="label" tone="electric">
            PERSONAL LIFE DASHBOARD
          </AppText>
          <AppText variant="display" style={styles.wordmark}>
            TRACK
          </AppText>
          <AppText tone="secondary">Fitness · Finances · Career</AppText>
        </View>

        <GlassCard style={styles.card}>
          <View style={styles.form}>
            {notice ? <AppText tone="secondary">{notice}</AppText> : null}
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              error={error}
            />
            <Button label="Sign in" onPress={submit} loading={busy} />
          </View>
        </GlassCard>

        <AppText variant="caption" tone="muted" align="center">
          Private single-user app. New accounts cannot be created.
        </AppText>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'space-between' },
  brand: { gap: spacing.xs },
  wordmark: { fontSize: 48, lineHeight: 54, letterSpacing: 6, color: colors.chrome },
  card: { marginVertical: spacing.xl },
  form: { gap: spacing.lg },
});
