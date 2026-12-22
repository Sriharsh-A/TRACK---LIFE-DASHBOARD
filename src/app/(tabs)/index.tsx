import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Button, Gauge, Icon, Row, Screen, colors, spacing } from '@/ui';
import { supabase } from '@/data/supabase';
import { useAuth } from '@/stores/authStore';
import { useSync } from '@/stores/syncStore';
import { weekdayName } from '@/features/fitness/domain/dates';
import { useSteps } from '@/features/fitness/stepsStore';
import { useFitness } from '@/features/fitness/useFitness';
import { useFitnessRefresh, useToday } from '@/features/fitness/useToday';
import { useCareer } from '@/features/career/useCareer';
import { ConnectionNotice } from '@/features/home/ConnectionNotice';
import { formatDay, greetingFor } from '@/features/home/greeting';
import { SyncStatusCard, relative } from '@/features/settings/SyncStatusCard';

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
  const sync = useSync();
  const data = useFitness();
  const ready = !data.loading && !data.error && !!data.fitness?.setup_completed_at;
  const { refresh, planError } = useFitnessRefresh(ready);
  const reading = useSteps((s) => s.running);
  const today = useToday(data);
  const { career, loading, error: careerError } = useCareer();
  const tasks = career?.plan.tasks ?? [];
  const careerState = career ? (tasks.length ? `${tasks.filter((t) => t.done).length} of ${tasks.length} done today` : 'Nothing planned today') : loading ? '' : careerError ? 'Could not be read' : 'Not set up yet';
  const name = profile.data?.display_name ?? data.profile?.display_name;
  const goal = data.fitness?.daily_step_target ?? 0;
  const syncNeedsYou = !sync.online || !verified || sync.failed > 0 || sync.pending > 0 || !!sync.lastError;

  const pull = async () => {
    await Promise.all([refresh(), useAuth.getState().verify().then((ok) => (ok ? profile.refetch() : undefined))]);
  };

  return (
    <Screen refreshing={profile.isRefetching || reading} onRefresh={() => void pull()}>
      <View>
        <AppText variant="bodyStrong">{name ? `${greetingFor(now)}, ${name}` : greetingFor(now)}</AppText>
        <AppText tone="secondary">{formatDay(now)}</AppText>
      </View>

      <Lead data={data} ready={ready} today={today} />
      {planError ? <AppText tone="danger">{planError}</AppText> : null}

      {ready ? (
        <Pressable onPress={() => router.push('/fit/steps')} accessibilityRole="button" accessibilityLabel={today.steps === null ? 'Steps today: no data' : `Steps today: ${today.steps} of ${goal}`} style={({ pressed }) => [styles.steps, pressed && styles.pressed]}>
          <View style={styles.between}>
            <View>
              <AppText variant="label" tone="secondary">Steps today</AppText>
              <AppText variant="metric" tone={today.steps === null ? 'muted' : 'primary'}>{today.steps === null ? '–' : today.steps.toLocaleString('en-IN')}</AppText>
            </View>
            <AppText variant="number" tone="secondary" style={styles.goal}>{today.steps === null ? 'No data yet' : `of ${goal.toLocaleString('en-IN')}`}</AppText>
          </View>
          <Gauge progress={today.steps === null ? null : today.steps / goal} label={`Steps today, goal ${goal}`} height={24} />
        </Pressable>
      ) : null}

      <View style={styles.index}>
        <Pillar name="Fitness" state={ready ? (today.week.planned ? `${today.week.done} of ${today.week.planned} this week` : 'No workouts planned') : 'Not set up yet'} onPress={() => router.navigate('/fitness')} />
        <Pillar name="Career" state={careerState} onPress={() => router.navigate('/career')} />
        <Pillar name="Finances" state="Not built yet" />
      </View>

      {!verified || profile.isError ? <ConnectionNotice verified={verified} error={profile.error?.message ?? null} /> : null}
      {syncNeedsYou ? (
        <SyncStatusCard />
      ) : (
        <Row label={profile.isPending ? 'Connecting…' : 'Everything is synced'} detail={`Last sync: ${relative(sync.lastSyncAt)}`} last hint="Opens Settings" onPress={() => router.navigate('/settings')} />
      )}
    </Screen>
  );
}

/** The one thing today is about, said large. */
function Lead({ data, ready, today: { next, preview, doneToday, upcoming } }: { data: ReturnType<typeof useFitness>; ready: boolean; today: ReturnType<typeof useToday> }) {
  if (data.loading) return null;
  if (data.running) return <Statement text={data.running.title} detail={data.running.paused_at ? 'Your workout is paused.' : 'Your workout is running.'} action="Continue workout" onPress={() => router.push('/fit/session')} />;
  if (!ready) return <Statement text="Start with your body." detail={data.error ? 'Your fitness data could not be read. Open Fitness for details.' : 'Tell TRACK your goals, equipment and injuries, and it plans your week.'} action="Open Fitness" onPress={() => router.navigate('/fitness')} />;
  if (next) {
    const count = preview?.items.length ?? 0;
    return <Statement text={next.title} detail={preview && count ? `${count} exercises, about ${preview.minutes} minutes` : 'No safe exercise fits. Open it to change the settings.'} action="View workout" onPress={() => router.push({ pathname: '/fit/preview', params: { id: next.id } })} />;
  }
  return <Statement text={doneToday ? 'Workout done.' : 'Rest day.'} detail={upcoming ? `Next: ${upcoming.title}, ${weekdayName(upcoming.planned_for!)}` : 'Nothing planned yet.'} />;
}

function Statement({ text, detail, action, onPress }: { text: string; detail: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.lead}>
      <AppText variant="poster" accessibilityRole="header">{text}</AppText>
      <AppText tone="secondary">{detail}</AppText>
      {action && onPress ? <Button size="large" label={action} onPress={onPress} style={styles.action} /> : null}
    </View>
  );
}

/** Modules that do not exist yet say so, and cannot be tapped. */
function Pillar({ name, state, onPress }: { name: string; state: string; onPress?: () => void }) {
  const body = (
    <>
      <AppText variant="title" tone={onPress ? 'primary' : 'muted'} style={styles.flex}>{name}</AppText>
      <AppText variant="label" tone="secondary">{state}</AppText>
      {onPress ? <Icon name="next" size={16} color={colors.textSecondary} /> : null}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}, ${state}`} style={({ pressed }) => [styles.pillar, pressed && styles.pressed]}>{body}</Pressable>
  ) : (
    <View style={styles.pillar} accessible accessibilityLabel={`${name}, ${state}`}>{body}</View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  lead: { gap: spacing.md, paddingTop: spacing.xxl, paddingBottom: spacing.lg },
  action: { marginTop: spacing.md },
  steps: { gap: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  goal: { marginBottom: 8 },
  index: { marginTop: spacing.sm },
  pillar: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line },
});
