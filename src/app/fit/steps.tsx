import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, BarChart, Button, GlassCard, Row, Screen, Stat, spacing } from '@/ui';
import { addDays, shortDate, weekdayName } from '@/features/fitness/domain/dates';
import { sourceName } from '@/features/fitness/domain/steps';
import { useSteps } from '@/features/fitness/stepsStore';
import { useFitness, useStepRows } from '@/features/fitness/useFitness';
import { openHealthSettings } from '@/integrations/healthConnect';

const PROBLEM: Partial<Record<ReturnType<typeof useSteps.getState>['status'], string>> = {
  checking: 'Checking Health Connect.',
  'needs-build': 'This TRACK build does not include Health Connect. Install the newest development build.',
  unavailable: 'Health Connect is not available on this phone, so TRACK cannot show steps.',
  'needs-update': 'Health Connect needs an update. Update it in the Play Store, then come back.',
  'not-granted': 'TRACK asks for one permission: reading your steps. It cannot see other health data and never writes any.',
};

export default function StepsScreen() {
  const { today, fitness } = useFitness();
  const rows = useStepRows();
  const { status, running, lastSync, sources, error, declined, refresh, connect } = useSteps();
  useEffect(() => void refresh(), [refresh]);
  const goal = fitness?.daily_step_target ?? 8000;
  const byDay = new Map(rows.map((r) => [r.activity_date, r.steps]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const known = days.map((d) => byDay.get(d)).filter((s): s is number => s !== undefined);
  const todaySteps = byDay.get(today);

  return (
    <Screen back eyebrow="HEALTH CONNECT" title="Steps" refreshing={running} onRefresh={() => void refresh()}>
      <GlassCard accent>
        <View style={styles.gap}>
          <View style={styles.row}>
            <Stat label="Today" value={todaySteps === undefined ? null : todaySteps.toLocaleString('en-IN')} note={`Goal ${goal.toLocaleString('en-IN')}`} />
            <Stat label="7-day average" value={known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length).toLocaleString('en-IN') : null} note={known.length ? `${known.length} of 7 days have data` : 'No data yet'} />
          </View>
          {known.length ? (
            <BarChart
              goal={goal}
              format={(n) => `${Math.round(n).toLocaleString('en-IN')} steps`}
              summary={`Steps in the last 7 days. ${known.length} days have data.`}
              bars={days.map((d) => ({ y: byDay.get(d) ?? null, label: `${weekdayName(d)}, ${shortDate(d)}`, short: weekdayName(d).slice(0, 2) }))}
            />
          ) : null}
        </View>
      </GlassCard>

      <GlassCard index={1}>
        <View style={styles.gap}>
          <AppText variant="heading">Connection</AppText>
          {PROBLEM[status] ? <AppText tone="secondary">{PROBLEM[status]}</AppText> : null}
          {status === 'not-granted' ? (
            <>
              {declined ? <AppText tone="warning">Permission was not given. If Android no longer asks, open Health Connect and allow Steps for TRACK there.</AppText> : null}
              <Button label="Allow step access" onPress={() => void connect()} />
              {declined ? <Button label="Open Health Connect" variant="glass" onPress={() => void openHealthSettings()} /> : null}
            </>
          ) : null}
          {status === 'connected' ? (
            <>
              <Row label="Sources" detail={sources.length ? sources.map(sourceName).join(', ') : 'No app has shared steps yet'} last />
              <AppText variant="caption" tone="muted">If several apps count your steps, Health Connect counts overlapping steps once, using the app order you choose under Data sources and priority.</AppText>
              <Button label="Read steps now" variant="glass" loading={running} onPress={() => void refresh()} />
              <Button label="Open Health Connect" variant="ghost" onPress={() => void openHealthSettings()} />
            </>
          ) : null}
          <Row label="Last read" value={lastSync ? new Date(lastSync).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never'} last />
          {error ? <AppText variant="caption" tone="danger">{error}</AppText> : null}
        </View>
      </GlassCard>

      {status === 'connected' || status === 'not-granted' ? (
        <GlassCard index={2}>
          <AppText variant="heading">Using Samsung Health?</AppText>
          <AppText tone="secondary">Open Samsung Health, then Settings, then Health Connect, and allow it to share steps. The names can differ between versions. New steps can take a few minutes to arrive.</AppText>
        </GlassCard>
      ) : null}
      <Button label="Change step goal" variant="ghost" onPress={() => router.push({ pathname: '/fit/setup', params: { step: 'lifestyle' } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.md } });
