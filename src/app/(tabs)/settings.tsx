import { useEffect, useState } from 'react';
import { Switch } from 'react-native';
import Constants from 'expo-constants';
import { AppText, Button, GlassCard, Row, Screen, colors } from '@/ui';
import { getCipherVersion, getDb } from '@/data/sqlite/db';
import { useAuth } from '@/stores/authStore';
import { useLock } from '@/stores/lockStore';
import { usePrivacy } from '@/stores/privacyStore';
import { recentsHidden } from '@/integrations/screenPrivacy';
import { getBiometricAvailability, type BiometricAvailability } from '@/integrations/biometrics';
import { confirmSignOut } from '@/features/settings/confirmSignOut';
import { SyncStatusCard } from '@/features/settings/SyncStatusCard';

export default function SettingsScreen() {
  const session = useAuth((s) => s.session);
  const lockEnabled = useLock((s) => s.enabled);
  const setLockEnabled = useLock((s) => s.setEnabled);
  const screenshotsAllowed = usePrivacy((s) => s.screenshotsAllowed);
  const setScreenshotsAllowed = usePrivacy((s) => s.setScreenshotsAllowed);
  const [cipher, setCipher] = useState<string | null>(null);
  const [bio, setBio] = useState<BiometricAvailability | null>(null);

  useEffect(() => {
    void getBiometricAvailability().then(setBio);
    void getDb().then(() => setCipher(getCipherVersion()), () => undefined);
  }, []);

  return (
    <Screen eyebrow="PREFERENCES" title="Settings">
      <GlassCard index={0}>
        <AppText variant="heading">Account</AppText>
        <Row label="Signed in as" value={session?.user.email ?? '—'} last />
      </GlassCard>

      <GlassCard index={1}>
        <AppText variant="heading">Security</AppText>
        <Row
          label="Fingerprint lock"
          detail={
            bio === 'available'
              ? 'Ask for fingerprint or PIN after 1 minute in the background'
              : bio === 'no-screen-lock'
                ? 'Add a PIN or fingerprint in Android settings to use this'
                : 'Checking…'
          }
          right={
            <Switch
              value={lockEnabled && bio === 'available'}
              disabled={bio !== 'available'}
              onValueChange={setLockEnabled}
              trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
              thumbColor={colors.textPrimary}
              accessibilityLabel="Fingerprint lock"
            />
          }
        />
        <Row label="Data on this phone" detail={cipher ? `Encrypted with SQLCipher ${cipher}` : 'Not opened yet'} />
        <Row
          label="Allow screenshots"
          detail="Sign-in, unlock and Finances are always blocked"
          right={
            <Switch
              value={screenshotsAllowed}
              onValueChange={setScreenshotsAllowed}
              trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
              thumbColor={colors.textPrimary}
              accessibilityLabel="Allow screenshots"
            />
          }
        />
        <Row
          label="Preview in recent apps"
          detail={
            recentsHidden
              ? 'Always hidden by Android'
              : screenshotsAllowed
                ? 'Hidden as you leave TRACK. The next TRACK build lets Android guarantee it'
                : 'Hidden, because screenshots are blocked'
          }
          last
        />
      </GlassCard>

      <SyncStatusCard index={2} />

      <GlassCard index={3}>
        <Row label="App version" value={Constants.expoConfig?.version ?? '—'} last />
      </GlassCard>

      <Button label="Sign out" variant="danger" onPress={() => void confirmSignOut()} />
    </Screen>
  );
}
