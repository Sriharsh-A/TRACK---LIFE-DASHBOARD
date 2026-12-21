import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { AppText, GlassCard, Screen, colors, spacing } from '@/ui';
import { supabase } from '@/data/supabase';
import { useAuth } from '@/stores/authStore';
import { formatLongDate, greetingFor } from '@/features/home/greeting';
import { SyncStatusCard } from '@/features/settings/SyncStatusCard';
import { NotBuiltYet } from '@/features/shared/NotBuiltYet';

/** Reads your profile straight from the server, which also proves the RLS-protected connection works. */
function useProfile() {
  const verified = useAuth((s) => s.verified);
  return useQuery({
    enabled: verified,
    queryKey: ['profile'],
    queryFn: async () => {
      const { data, error } = await supabase().from('profiles').select('display_name').maybeSingle();
      if (error) throw new Error(error.message);
      return data as { display_name: string | null } | null;
    },
  });
}

export default function HomeScreen() {
  const now = new Date();
  const profile = useProfile();
  const verified = useAuth((s) => s.verified);
  const name = profile.data?.display_name;

  return (
    <Screen eyebrow={formatLongDate(now).toUpperCase()} title={name ? `${greetingFor(now)}, ${name}` : greetingFor(now)} refreshing={profile.isRefetching} onRefresh={() => void useAuth.getState().verify().then((ok) => (ok ? profile.refetch() : undefined))}>
      <GlassCard index={0}>
        <View style={styles.row}>
          <View style={[styles.dot, { backgroundColor: !verified ? colors.warning : profile.isError ? colors.danger : profile.isSuccess ? colors.success : colors.textMuted }]} />
          <AppText variant="heading">
            {!verified ? 'Not connected' : profile.isError ? 'Database unreachable' : profile.isSuccess ? 'Connected to your database' : 'Connecting…'}
          </AppText>
        </View>
        <AppText tone="secondary" style={styles.sub}>
          {!verified
            ? 'TRACK is showing what is saved on this phone. It reconnects by itself when the internet is back.'
            : profile.isError
            ? `${profile.error.message}. Anything you enter is still saved on this phone.`
            : profile.isSuccess && !profile.data
              ? 'Set up your profile on the Fitness tab.'
              : 'Secure, signed-in connection with row-level security.'}
        </AppText>
      </GlassCard>

      <SyncStatusCard index={1} />

      <NotBuiltYet
        phase={5}
        items={['Daily progress across all three pillars', 'Upcoming goals and deadlines', 'Daily check-in']}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  sub: { marginTop: spacing.sm },
});
