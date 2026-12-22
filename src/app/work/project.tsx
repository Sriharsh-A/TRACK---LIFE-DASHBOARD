import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Icon, Row, Screen, Section, SetTrack, TextField, colors, spacing } from '@/ui';
import { shortDate } from '@/features/fitness/domain/dates';
import { confirm, goBack, openLink, useAction } from '@/features/career/actions';
import { Links, WithCareer } from '@/features/career/components/parts';
import { cleanUrl } from '@/features/career/domain/applications';
import { moduleBySlug, SKILL_NAME } from '@/features/career/domain/curriculum';
import { milestoneKey, milestonesOf, projectKeyOf } from '@/features/career/domain/planner';
import { templateBySlug } from '@/features/career/domain/projects';
import type { Project } from '@/features/career/domain/types';
import { PROJECT_STATUS } from '@/features/career/labels';
import { deleteProject, saveProject } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function ProjectScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <WithCareer title="Project">{(c) => <Detail key={key} c={c} id={key} />}</WithCareer>;
}

function Detail({ c: { data, states }, id }: { c: Career; id: string }) {
  const { error, busy, run } = useAction();
  const t = templateBySlug.get(id);
  const row = data.projects.find((p) => projectKeyOf(p) === id);
  if (!row && !t) return <Screen back home="/career" title="Project"><AppText tone="secondary">This project no longer exists.</AppText></Screen>;
  const status = row?.status ?? 'idea';
  const steps = t ? milestonesOf(t.slug, row) : row!.milestones;
  const done = steps.filter((m) => m.done_on).length;
  const next = steps.find((m) => !m.done_on);
  const early = t && status === 'idea' && !states.get(t.after)!.complete;
  const finished = status === 'completed' || status === 'published';
  const set = (patch: Partial<Project>) => void run(() => saveProject(id, patch));
  const openStep = (k: string) => router.push({ pathname: '/work/task', params: { key: milestoneKey(id, k) } });
  return (
    <Screen
      back home="/career" eyebrow={PROJECT_STATUS[status].toUpperCase()} title={row?.title ?? t!.title}
      footer={next && status !== 'skipped' && !finished ? <Button size="large" label={done ? 'Next step' : 'Start the first step'} onPress={() => openStep(next.key)} /> : status === 'completed' ? <Button size="large" label="Mark as published" loading={busy} onPress={() => set({ status: 'published' })} /> : undefined}
    >
      <View style={styles.gap}>
        <AppText variant="heading">{row?.description ?? t?.question}</AppText>
        {t ? <AppText tone="secondary">{t.result}</AppText> : null}
        {early ? <AppText variant="caption" tone="secondary">Planned after “{moduleBySlug.get(t.after)!.title}”. You can start earlier.</AppText> : null}
        {error ? <AppText tone="danger">{error}</AppText> : null}
      </View>
      {steps.length ? (
        <Section title="Steps" note={`${done} of ${steps.length}`}>
          <SetTrack groups={[{ key: 'm', total: steps.length, done, active: status === 'in_progress' }]} label={`${done} of ${steps.length} steps done`} />
          <View>{steps.map((m, i) => <Row key={m.key} label={m.title} detail={m.done_on ? `Done ${shortDate(m.done_on)}` : m.done} value={m.done_on ? undefined : `${m.minutes} min`} trailing={m.done_on ? <Icon name="check" size={20} color={colors.accent} strokeWidth={2.5} /> : undefined} last={i === steps.length - 1} onPress={() => openStep(m.key)} />)}</View>
        </Section>
      ) : null}
      {t ? <Section title="Data"><Links keys={t.data} title="Opens in your browser" /></Section> : null}
      <Result key={row?.id ?? 'new'} row={row} onSave={(patch) => run(() => saveProject(id, patch))} busy={busy} />
      <Card>
        <View style={styles.gap}>
          <AppText variant="caption" tone="secondary">Shows {(row?.skill_slugs ?? t!.skills).map((s) => SKILL_NAME[s]).join(', ')}.</AppText>
          {finished && !t ? null : finished ? null : status === 'skipped' ? <Button label="Plan it again" variant="secondary" onPress={() => set({ status: done ? 'in_progress' : 'idea' })} /> : <Button label="I finished this already" variant="secondary" onPress={() => set({ status: 'completed' })} />}
          {t && status !== 'skipped' && !finished ? <Button label="Leave it out" variant="ghost" onPress={() => set({ status: 'skipped' })} /> : null}
          {finished && t ? <Button label="Work on it again" variant="ghost" onPress={() => set({ status: 'in_progress', completed_on: null })} /> : null}
          {row && !t ? <Button label="Delete project" variant="danger" onPress={() => confirm(`Delete ${row.title}?`, 'It leaves your portfolio.', 'Delete', () => void run(() => deleteProject(row.id), goBack))} /> : null}
        </View>
      </Card>
    </Screen>
  );
}

/** What you can show and say about it. */
function Result({ row, onSave, busy }: { row: Project | undefined; onSave: (p: Partial<Project>) => Promise<void>; busy: boolean }) {
  const first = { repo_url: row?.repo_url ?? '', dashboard_url: row?.dashboard_url ?? '', writeup: row?.writeup ?? '', resume_line: row?.resume_line ?? '' };
  const [form, setForm] = useState(first);
  const [problem, setProblem] = useState<string | null>(null);
  const changed = (Object.keys(first) as (keyof typeof first)[]).some((k) => form[k] !== first[k]);
  const save = () => {
    const [repo, dash] = [cleanUrl(form.repo_url), cleanUrl(form.dashboard_url)];
    if (repo === 'bad' || dash === 'bad') return setProblem('One of the links is not complete.');
    setProblem(null);
    void onSave({ repo_url: repo, dashboard_url: dash, writeup: form.writeup.trim() || null, resume_line: form.resume_line.trim() || null })
      .then(() => setForm({ ...form, repo_url: repo ?? '', dashboard_url: dash ?? '', writeup: form.writeup.trim(), resume_line: form.resume_line.trim() }));
  };
  const field = (k: keyof typeof first) => ({ value: form[k], onChangeText: (v: string) => setForm({ ...form, [k]: v }) });
  return (
    <Section title="Result">
      <View style={styles.gap}>
        <TextField label="Findings" {...field('writeup')} multiline maxLength={8000} placeholder="Three findings, each with a number" style={styles.notes} />
        <TextField label="Line for your resume" {...field('resume_line')} multiline maxLength={600} placeholder="Analysed … with …, found …" style={styles.notes} />
        <TextField label="Link to code or file" {...field('repo_url')} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={1000} />
        <TextField label="Link to dashboard or video" {...field('dashboard_url')} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={1000} />
        {problem ? <AppText tone="danger">{problem}</AppText> : null}
        {changed ? <Button label="Save" variant="secondary" loading={busy} onPress={save} /> : null}
        {!changed && row?.repo_url ? <Button label="Open the project link" variant="ghost" onPress={() => openLink(row.repo_url!)} /> : null}
        {!changed && row?.dashboard_url ? <Button label="Open the dashboard link" variant="ghost" onPress={() => openLink(row.dashboard_url!)} /> : null}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, notes: { minHeight: 90, textAlignVertical: 'top', paddingTop: spacing.md } });
