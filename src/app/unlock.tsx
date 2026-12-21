import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, GlassCard, spacing } from '@/ui';
import { authenticate, getBiometricAvailability, type BiometricAvailability } from '@/integrations/biometrics';
import { useAuth } from '@/stores/authStore';
import { useLock } from '@/stores/lockStore';
import { confirmSignOut } from '@/features/settings/confirmSignOut';

export default function UnlockScreen() {
  const unlock = useLock((s) => s.unlock);
  const setEnabled = useLock((s) => s.setEnabled);
  const verified = useAuth((s) => s.verified);
  const [availability, setAvailability] = useState<BiometricAvailability | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const tryUnlock = useCallback(async () => {
    setMessage(null);
    const result = await authenticate();
    if (result.ok) unlock();
    else if (result.reason !== 'user_cancel' && result.reason !== 'system_cancel') setMessage('Not recognised. Try again.');
  }, [unlock]);

  useEffect(() => {
    void getBiometricAvailability().then((a) => {
      setAvailability(a);
      if (a === 'available') void tryUnlock();
    });
  }, [tryUnlock]);

  return (
    <View style={styles.container}>
      <GlassCard>
        <View style={styles.inner}>
          <AppText variant="title">TRACK is locked</AppText>
          {availability === 'available' || availability === null ? (
            <>
              <AppText tone="secondary">Use your fingerprint or device PIN to continue.</AppText>
              {message ? <AppText tone="danger">{message}</AppText> : null}
              <Button label="Unlock" onPress={tryUnlock} />
            </>
          ) : (
            <>
              <AppText tone="secondary">
                {verified
                  ? 'This phone has no screen lock, so the app lock cannot work here. Add a PIN or fingerprint in Android settings to use it.'
                  : 'This phone has no screen lock, so TRACK cannot confirm it is you while offline. Connect to the internet, or add a PIN or fingerprint in Android settings and reopen TRACK.'}
              </AppText>
              {verified ? <Button label="Continue without app lock" variant="glass" onPress={() => setEnabled(false)} /> : null}
            </>
          )}
          <Button label="Sign out" variant="ghost" onPress={() => void confirmSignOut()} />
        </View>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  inner: { gap: spacing.lg },
});
