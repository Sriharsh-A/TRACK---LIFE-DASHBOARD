import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, Icon, Row, Screen, colors, radius, spacing } from '@/ui';
import { message } from '@/features/fitness/labels';
import { useSync } from '@/stores/syncStore';
import { openLink, taskHref } from '../actions';
import type { PlanTask } from '../domain/planner';
import { resource, type ResourceKey } from '../domain/resources';
import { useCareer, type Career } from '../useCareer';

/** Shows a Career screen once its data is there, and says so when it is not. */
export function WithCareer({ title, tab = false, children }: { title: string; tab?: boolean; children: (career: Career) => ReactNode }) {
  const { loading, error, career } = useCareer();
  if (career) return children(career);
  return (
    <Screen title={title} back={!tab}>
      {loading ? <ActivityIndicator color={colors.textPrimary} style={styles.loader} /> : error ? <Card><AppText tone="danger">{message(error)}</AppText></Card> : <Welcome />}
    </Screen>
  );
}

/** Setup starts only once we know there is nothing saved on the server. */
function Welcome() {
  const { hydrated, online, running, lastError, syncNow } = useSync();
  return hydrated ? (
    <Card raised><View style={styles.gap}>
      <AppText variant="display">Become employable.</AppText>
      <AppText tone="secondary">Tell TRACK your target dates, your hours and what you already know. It plans what to study each day, what to build for your portfolio and when to apply. It takes about three minutes.</AppText>
      <Button size="large" label="Set up career" onPress={() => router.push('/work/setup')} />
      <AppText variant="caption" tone="secondary">A plan prepares you. It cannot promise a job.</AppText>
    </View></Card>
  ) : (
    <Card><View style={styles.gap}>
      <AppText variant="heading">{running ? 'Looking for your saved plan' : online ? 'Your data has not been downloaded yet' : 'Connect to the internet once'}</AppText>
      <AppText tone="secondary">TRACK checks your database for an existing career plan before starting a new one. After that, everything here works offline.</AppText>
      {lastError ? <AppText variant="caption" tone="danger">{lastError}</AppText> : null}
      <Button label="Check again" variant="secondary" loading={running} disabled={!online} onPress={() => void syncNow()} />
    </View></Card>
  );
}

const KIND: Record<PlanTask['kind'], string> = { learn: 'Learn', practice: 'Exercise', again: 'Repeat', check: 'Check', milestone: 'Project', review: 'Review', apply: 'Apply', ready: 'Prepare', mock: 'Interview', prep: 'Interview', custom: 'Your task' };

/** One planned task. Done tasks step back and keep their tick. */
export function TaskRow({ task: t, last, today = true }: { task: PlanTask; last: boolean; today?: boolean }) {
  const title = t.title.replace(/^(Exercise|Check): /, '');
  const detail = [t.kind === 'milestone' || t.kind === 'review' || t.kind === 'apply' ? null : KIND[t.kind], t.kind === 'practice' || t.kind === 'learn' || t.kind === 'check' || t.kind === 'again' || t.kind === 'milestone' || t.kind === 'review' || t.kind === 'prep' ? t.detail : null, t.left ? `${t.left} min left after this` : null].filter(Boolean).join(' · ');
  const body = (
    <>
      {today ? <View style={[styles.box, t.done && styles.boxDone]}>{t.done ? <Icon name="check" size={16} color={colors.ink} strokeWidth={2.5} /> : null}</View> : null}
      <View style={styles.flex}>
        <AppText tone={t.done ? 'secondary' : 'primary'}>{title}</AppText>
        {detail ? <AppText variant="caption" tone="secondary">{detail}</AppText> : null}
      </View>
      <AppText variant="number" tone="secondary">{t.minutes} min</AppText>
    </>
  );
  const box = [styles.task, !last && styles.rule];
  if (!today) return <View style={box}>{body}</View>;
  return (
    <Pressable onPress={() => router.push(taskHref(t))} accessibilityRole="button" accessibilityLabel={`${t.done ? 'Done: ' : ''}${title}, ${detail}, ${t.minutes} minutes`} style={({ pressed }) => [box, pressed && styles.pressed]}>{body}</Pressable>
  );
}

export function Links({ keys, title = 'Material' }: { keys: readonly ResourceKey[]; title?: string }) {
  if (!keys.length) return null;
  return (
    <View>
      <AppText variant="label" tone="secondary">{title}</AppText>
      {keys.map((k, i) => {
        const r = resource(k);
        return <Row key={k} label={r.title} detail={[r.source, r.cost].filter(Boolean).join(' · ')} hint="Opens your browser" last={i === keys.length - 1} onPress={() => openLink(r.url)} />;
      })}
    </View>
  );
}

export function Points({ items, title }: { items: readonly string[]; title?: string }) {
  return (
    <View style={styles.points}>
      {title ? <AppText variant="label" tone="secondary">{title}</AppText> : null}
      {items.map((t) => (
        <View key={t} style={styles.point}>
          <View style={styles.dash} />
          <AppText style={styles.flex}>{t}</AppText>
        </View>
      ))}
    </View>
  );
}

/** A line to tick. */
export function Tick({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} style={({ pressed }) => [styles.tick, pressed && styles.pressed]}>
      <View style={[styles.box, on && styles.boxOn]}>{on ? <Icon name="check" size={16} color={colors.ink} strokeWidth={2.5} /> : null}</View>
      <AppText style={styles.flex}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xxxl },
  gap: { gap: spacing.md },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  task: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rule: { borderBottomWidth: 1, borderBottomColor: colors.line },
  box: { width: 24, height: 24, borderRadius: radius.xs, borderWidth: 1.5, borderColor: colors.textSecondary, alignItems: 'center', justifyContent: 'center' },
  boxDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  boxOn: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  points: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.md },
  dash: { width: 12, height: 2, marginTop: 11, backgroundColor: colors.lineStrong },
  tick: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
});
