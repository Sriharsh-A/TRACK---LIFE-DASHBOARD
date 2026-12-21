import { Alert, StyleSheet, View } from 'react-native';
import { AppText, Button, GlassCard, spacing } from '@/ui';
import { useDb } from '@/stores/dbStore';
import { useSync } from '@/stores/syncStore';

const TEXT: Record<string, string> = {
  'no-encryption': 'This TRACK build cannot encrypt data on the phone, so nothing is stored. Install the newest development build.',
  'not-encrypted': 'The encryption check failed, so nothing more is stored. Install the newest development build.',
  'key-unavailable': 'Android could not read the key that protects your saved data. This is often temporary: try again, or restart the phone.',
  'key-lost': 'The key that protects the data on this phone is gone, so that data cannot be read any more. Everything already uploaded is safe on the server.',
  unreadable: 'The data saved on this phone cannot be opened. Everything already uploaded is safe on the server.',
  other: 'The data saved on this phone could not be opened. Try again, or restart TRACK.',
};

export function DatabaseProblem() {
  const { problem, detail, busy, check, reset } = useDb();
  const canReset = problem === 'key-lost' || problem === 'unreadable';
  const confirmReset = () =>
    Alert.alert('Start again from the server?', 'The unreadable data on this phone is deleted, and your uploaded data is downloaded again. Changes that were never uploaded are lost.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete and download', style: 'destructive', onPress: () => void reset().then(() => useSync.getState().syncNow()) },
    ]);
  return (
    <View style={styles.center}>
      <GlassCard>
        <View style={styles.inner}>
          <AppText variant="title">Saved data is not available</AppText>
          <AppText tone="secondary">{TEXT[problem ?? 'other']}</AppText>
          {problem === 'other' && detail ? <AppText variant="caption" tone="muted">{detail}</AppText> : null}
          <Button label="Try again" onPress={() => void check()} loading={busy} />
          {canReset ? <Button label="Start again from the server" variant="danger" onPress={confirmReset} disabled={busy} /> : null}
        </View>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  inner: { gap: spacing.lg },
});
