import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, GlassCard, Row, colors, spacing } from '@/ui';
import { useAuth } from '@/stores/authStore';
import { useSync } from '@/stores/syncStore';

function relative(ts: number | null): string {
  if (!ts) return 'Not yet';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(ts).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
}

/** Honest view of the offline queue: what is waiting, what failed, and why. */
export function SyncStatusCard({ index = 0 }: { index?: number }) {
  const { online, running, pending, failed, lastSyncAt, lastError, syncNow, retryFailed, refreshCounts } = useSync();

  useEffect(() => {
    void refreshCounts();
  }, [refreshCounts]);

  const verified = useAuth((s) => s.verified);
  const dot = !online || !verified ? colors.warning : failed > 0 ? colors.danger : pending > 0 ? colors.electric : colors.success;
  const headline = !online ? 'Offline. Changes are saved on this phone.' : !verified ? 'Reconnecting. Changes are saved on this phone.' : failed > 0 ? 'Some changes need attention' : pending > 0 ? 'Syncing changes' : 'Everything is synced';

  return (
    <GlassCard index={index}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <AppText variant="heading" style={styles.flex}>
          {headline}
        </AppText>
      </View>
      <Row label="Waiting to upload" value={String(pending)} />
      <Row label="Failed (kept, not deleted)" value={String(failed)} />
      <Row label="Last sync" value={relative(lastSyncAt)} last={!lastError} />
      {lastError ? (
        <AppText variant="caption" tone="danger" style={styles.error}>
          {lastError}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <Button label="Sync now" variant="glass" onPress={() => void syncNow()} loading={running} disabled={!online} style={styles.flex} />
        {failed > 0 ? <Button label="Retry failed" variant="glass" onPress={() => void retryFailed()} style={styles.flex} /> : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flex: { flex: 1 },
  error: { marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
