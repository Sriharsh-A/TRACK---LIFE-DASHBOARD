import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, Choice, MultiChoice, Row, Screen, Section, SetTrack, TextField, spacing } from '@/ui';
import { useAction } from '@/features/career/actions';
import { WithCareer } from '@/features/career/components/parts';
import { cleanUrl } from '@/features/career/domain/applications';
import { SKILL_NAME, SKILL_SLUGS, type SkillSlug } from '@/features/career/domain/curriculum';
import { milestonesOf } from '@/features/career/domain/planner';
import { TEMPLATES } from '@/features/career/domain/projects';
import { PROJECT_STATUS } from '@/features/career/labels';
import { addProject } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

const open = (key: string) => router.push({ pathname: '/work/project', params: { key } });

export default function ProjectsScreen() {
  return <WithCareer title="Portfolio">{(c) => <Projects c={c} />}</WithCareer>;
}

function Projects({ c: { data } }: { c: Career }) {
  const [adding, setAdding] = useState(false);
  const own = data.projects.filter((p) => !p.template_slug);
  const templates = TEMPLATES.map((t) => {
    const row = data.projects.find((p) => p.template_slug === t.slug);
    const steps = milestonesOf(t.slug, row);
    return { t, status: row?.status ?? 'idea', done: steps.filter((m) => m.done_on).length, total: steps.length };
  });
  return (
    <Screen back home="/career" title="Portfolio">
      <AppText tone="secondary">Two good projects say more than ten courses. Each one answers a business question, and its steps appear in your daily plan when you know enough.</AppText>
      {templates.map(({ t, status, done, total }) => (
        <Section key={t.slug} title={t.title} note={PROJECT_STATUS[status]} hint="Opens the project" onPress={() => open(t.slug)}>
          <AppText tone="secondary">{t.question}</AppText>
          {status === 'skipped' ? null : <SetTrack groups={[{ key: 'm', total, done, active: status === 'in_progress' }]} label={`${done} of ${total} steps done`} />}
          <AppText variant="caption" tone="secondary">{t.skills.map((s) => SKILL_NAME[s]).join(', ')}{t.tier === 'job' ? ' · For the job target' : ''}</AppText>
        </Section>
      ))}
      <Section title="Your own projects">
        {own.length ? <View>{own.map((p, i) => <Row key={p.id} label={p.title} detail={p.skill_slugs.map((s) => SKILL_NAME[s]).join(', ')} value={PROJECT_STATUS[p.status]} last={i === own.length - 1} onPress={() => open(p.id)} />)}</View> : <AppText tone="secondary">Add projects you already finished, or a new idea of your own.</AppText>}
        {adding ? <AddProject done={(id) => { setAdding(false); if (id) open(id); }} /> : <Button label="Add a project" variant="secondary" onPress={() => setAdding(true)} />}
      </Section>
    </Screen>
  );
}

const STEPS = [['Write the question and the plan', 45], ['Get and clean the data', 90], ['Analyse', 90], ['Build the result', 90], ['Write it up and publish', 60]] as const;

function AddProject({ done }: { done: (id: string | null) => void }) {
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [skills, setSkills] = useState<SkillSlug[]>([]);
  const [status, setStatus] = useState<'in_progress' | 'completed'>('completed');
  const [link, setLink] = useState('');
  const { error, setError, busy, run } = useAction();
  const save = () => {
    const url = cleanUrl(link);
    if (!title.trim()) return setError('Give the project a name.');
    if (!skills.length) return setError('Choose at least one skill it shows.');
    if (url === 'bad') return setError('This link is not complete.');
    let id: string | null = null;
    void run(async () => {
      id = await addProject({ title, description: question.trim() || null, skill_slugs: skills, status, repo_url: url, steps: status === 'in_progress' ? STEPS.map(([t, minutes]) => ({ title: t, minutes })) : [] });
    }, () => done(id));
  };
  return (
    <Card raised>
      <View style={styles.gap}>
        <TextField label="Name" value={title} onChangeText={setTitle} maxLength={160} />
        <TextField label="Which question does it answer?" value={question} onChangeText={setQuestion} multiline maxLength={2000} />
        <Choice label="Status" options={[['completed', 'Already finished'], ['in_progress', 'Working on it']]} value={status} onChange={setStatus} />
        <MultiChoice label="Skills it shows" options={SKILL_SLUGS.map((s) => [s, SKILL_NAME[s]] as const)} value={skills} onChange={setSkills} />
        <TextField label="Link (optional)" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={1000} />
        {status === 'in_progress' ? <AppText variant="caption" tone="secondary">TRACK adds five steps to your plan. You can tick them off as you go.</AppText> : null}
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <View style={styles.row}>
          <Button label="Cancel" variant="secondary" onPress={() => done(null)} style={styles.flex} />
          <Button label="Save" loading={busy} onPress={save} style={styles.flex} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 } });
