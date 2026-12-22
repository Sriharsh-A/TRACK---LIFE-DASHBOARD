import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Choice, Row, Screen, Section, TextField, spacing } from '@/ui';
import { shortDate } from '@/features/fitness/domain/dates';
import { confirm, goBack, openLink, useAction } from '@/features/career/actions';
import { WithCareer } from '@/features/career/components/parts';
import { cleanUrl, STATUSES } from '@/features/career/domain/applications';
import { localDay } from '@/features/career/domain/planner';
import { readDay, readMoment, showDay, typeDay } from '@/features/career/domain/setup';
import type { Application, ApplicationStatus, Interview } from '@/features/career/domain/types';
import { addInterview, deleteApplication, deleteInterview, moveApplication, saveApplication, saveInterview } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function ApplicationScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <WithCareer title="Application">
      {(c) => {
        const row = c.data.applications.find((a) => a.id === id);
        if (id && !row) return <Screen back home="/career" title="Application"><AppText tone="secondary">This application no longer exists.</AppText></Screen>;
        return row ? <Detail key={row.id} c={c} a={row} /> : <Form c={c} row={null} done={(newId) => router.replace({ pathname: '/work/application', params: { id: newId } })} />;
      }}
    </WithCareer>
  );
}

function Detail({ c, a }: { c: Career; a: Application }) {
  const [editing, setEditing] = useState(false);
  const { error, busy, run } = useAction();
  const interviews = c.data.interviews.filter((i) => i.application_id === a.id).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at));
  const resume = c.data.resumes.find((r) => r.id === a.resume_id);
  if (editing) return <Form c={c} row={a} done={() => setEditing(false)} />;
  const facts: [string, string | null][] = [
    ['Type', a.application_type === 'internship' ? 'Internship' : 'Job'], ['Location', a.location], ['Found on', a.source], ['Contact', a.contact], ['Applied', a.applied_on && shortDate(a.applied_on)],
    ['Deadline', a.deadline_on && shortDate(a.deadline_on)], ['Next step', a.next_step || a.next_step_on ? [a.next_step, a.next_step_on && shortDate(a.next_step_on)].filter(Boolean).join(', ') : null], ['Resume', resume?.version_label ?? null],
  ];
  const known = facts.filter((f): f is [string, string] => !!f[1]);
  return (
    <Screen back home="/career" eyebrow={a.role_title.toUpperCase()} title={a.company}>
      <Choice label="Status" options={STATUSES} value={a.status} onChange={(s) => void run(() => moveApplication(a.id, s))} />
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <Section title="Interviews">
        {interviews.map((i) => <InterviewCard key={i.id} i={i} />)}
        <AddInterview id={a.id} />
      </Section>
      <Section title="Details">
        <View>{known.map(([k, v], i) => <Row key={k} label={k} value={v} last={i === known.length - 1} />)}</View>
        {a.notes ? <AppText selectable>{a.notes}</AppText> : null}
        {a.job_url ? <Button label="Open the job page" variant="secondary" onPress={() => openLink(a.job_url!)} /> : null}
        <Button label="Edit" variant="secondary" onPress={() => setEditing(true)} />
      </Section>
      {a.history.length ? <Section title="History"><View>{a.history.map((h, i) => <Row key={`${h.on}${i}`} label={STATUSES.find(([s]) => s === h.status)?.[1] ?? h.status} value={shortDate(h.on)} last={i === a.history.length - 1} />)}</View></Section> : null}
      <Button label="Delete application" variant="danger" loading={busy} onPress={() => confirm(`Delete ${a.company}?`, 'Its interviews go with it. To keep the record, set the status to Withdrawn instead.', 'Delete', () => void run(() => deleteApplication(a.id), goBack))} />
    </Screen>
  );
}

const OUTCOMES = [['pending', 'Open'], ['passed', 'Went on'], ['failed', 'Ended here'], ['cancelled', 'Cancelled']] as const;
function InterviewCard({ i }: { i: Interview }) {
  const [notes, setNotes] = useState(i.notes ?? '');
  const { error, run } = useAction();
  const time = new Date(i.scheduled_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return (
    <Card>
      <View style={styles.gap}>
        <View>
          <AppText variant="heading">{shortDate(localDay(i.scheduled_at))}, {time}</AppText>
          <AppText tone="secondary">{[i.round_name, i.mode].filter(Boolean).join(', ') || 'Interview'}</AppText>
        </View>
        <Choice options={OUTCOMES} value={i.outcome} onChange={(outcome) => void run(() => saveInterview(i.id, { outcome }))} />
        <TextField label="What did they ask? What will you do better?" value={notes} onChangeText={setNotes} multiline maxLength={8000} style={styles.notes} />
        {notes !== (i.notes ?? '') ? <Button label="Save notes" variant="secondary" onPress={() => void run(() => saveInterview(i.id, { notes: notes.trim() || null }), () => setNotes(notes.trim()))} /> : null}
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <Button label="Remove interview" variant="ghost" onPress={() => confirm('Remove this interview?', 'Its notes go with it.', 'Remove', () => void run(() => deleteInterview(i.id)))} />
      </View>
    </Card>
  );
}

function AddInterview({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [round, setRound] = useState('');
  const [mode, setMode] = useState<string | null>('Online');
  const { error, setError, busy, run } = useAction();
  if (!open) return <Button label="Add an interview" variant="secondary" onPress={() => setOpen(true)} />;
  const save = () => {
    const at = readMoment(day, time);
    if (!at) return setError('Write the day as day/month/year and the time like 14:30.');
    void run(() => addInterview({ application_id: id, scheduled_at: at, round_name: round.trim() || null, mode }), () => {
      setOpen(false);
      setDay('');
      setTime('');
      setRound('');
    });
  };
  return (
    <Card raised>
      <View style={styles.gap}>
        <View style={styles.row}>
          <View style={styles.flex}><TextField label="Day" value={day} onChangeText={(t) => setDay(typeDay(t, day))} placeholder="Day/month/year" keyboardType="numbers-and-punctuation" maxLength={10} /></View>
          <View style={styles.flex}><TextField label="Time" value={time} onChangeText={setTime} placeholder="14:30" keyboardType="numbers-and-punctuation" maxLength={5} /></View>
        </View>
        <TextField label="Round" value={round} onChangeText={setRound} placeholder="HR call, SQL test, case" maxLength={120} />
        <Choice label="Where" options={[['Online', 'Online'], ['Phone', 'Phone'], ['On site', 'On site']]} value={mode} onChange={setMode} />
        <AppText variant="caption" tone="secondary">TRACK plans preparation for the three days before.</AppText>
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <View style={styles.row}>
          <Button label="Cancel" variant="secondary" onPress={() => setOpen(false)} style={styles.flex} />
          <Button label="Save" loading={busy} onPress={save} style={styles.flex} />
        </View>
      </View>
    </Card>
  );
}

function Form({ c, row, done }: { c: Career; row: Application | null; done: (id: string) => void }) {
  const current = c.data.resumes.find((r) => r.is_current);
  const [f, setF] = useState({
    company: row?.company ?? '', role_title: row?.role_title ?? '', job_url: row?.job_url ?? '', location: row?.location ?? '', source: row?.source ?? '', contact: row?.contact ?? '',
    deadline: showDay(row?.deadline_on), applied: showDay(row?.applied_on), next_step: row?.next_step ?? '', next_on: showDay(row?.next_step_on), notes: row?.notes ?? '',
  });
  const [type, setType] = useState(row?.application_type ?? 'internship');
  const [status, setStatus] = useState<ApplicationStatus>(row?.status ?? 'saved');
  const [resume, setResume] = useState<string | null>(row ? row.resume_id : (current?.id ?? null));
  const { error, setError, busy, run } = useAction();
  const field = (k: keyof typeof f) => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: v }) });
  const day = (k: 'deadline' | 'applied' | 'next_on') => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: typeDay(v, f[k]) }), placeholder: 'Day/month/year', keyboardType: 'numbers-and-punctuation' as const, maxLength: 10 });
  const save = () => {
    const url = cleanUrl(f.job_url);
    if (!f.company.trim() || !f.role_title.trim()) return setError('Enter the company and the role.');
    if (url === 'bad') return setError('The link is not complete.');
    for (const [text, name] of [[f.deadline, 'deadline'], [f.applied, 'day you applied'], [f.next_on, 'next step']] as const) if (text.trim() && !readDay(text)) return setError(`Write the ${name} as day/month/year.`);
    const applied = readDay(f.applied);
    if (applied && applied > c.today) return setError('The day you applied is in the future.');
    let id = '';
    void run(async () => {
      id = await saveApplication(row?.id ?? null, {
        company: f.company.trim(), role_title: f.role_title.trim(), application_type: type, job_url: url, location: f.location.trim() || null, source: f.source.trim() || null, contact: f.contact.trim() || null,
        deadline_on: readDay(f.deadline), next_step: f.next_step.trim() || null, next_step_on: readDay(f.next_on), resume_id: resume, notes: f.notes.trim() || null, status, ...(f.applied.trim() ? { applied_on: applied } : {}),
      });
    }, () => done(id));
  };
  return (
    <Screen
      back={!row} home="/career" withTabBar={false} title={row ? 'Edit' : 'Add a job'}
      footer={
        <>
          {error ? <AppText tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
          <View style={styles.row}>
            {row ? <Button label="Cancel" variant="secondary" onPress={() => done(row.id)} style={styles.flex} /> : null}
            <Button label="Save" loading={busy} onPress={save} style={styles.flex} />
          </View>
        </>
      }
    >
      <TextField label="Company" {...field('company')} maxLength={160} />
      <TextField label="Role" {...field('role_title')} maxLength={160} placeholder="Data analyst intern" />
      <Choice options={[['internship', 'Internship'], ['job', 'Job']]} value={type} onChange={setType} />
      {row ? null : <Choice label="Status" options={[['saved', 'Saved for later'], ['applied', 'Applied']]} value={status} onChange={setStatus} />}
      <TextField label="Link" {...field('job_url')} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={1000} />
      <TextField label="Last day to apply" {...day('deadline')} />
      {status === 'saved' ? null : <TextField label="Day you applied" {...day('applied')} placeholder="Today" />}
      <TextField label="Location" {...field('location')} maxLength={160} />
      <TextField label="Where you found it" {...field('source')} maxLength={120} />
      <TextField label="Contact" {...field('contact')} maxLength={200} />
      {c.data.resumes.length ? <Choice label="Resume you used" options={c.data.resumes.map((r) => [r.id, r.version_label] as const)} value={resume} onChange={(r) => setResume(r === resume ? null : r)} /> : null}
      <TextField label="Next step" {...field('next_step')} maxLength={300} placeholder="Send a follow-up" />
      <TextField label="Next step on" {...day('next_on')} />
      <TextField label="Notes" {...field('notes')} multiline maxLength={8000} placeholder="Skills in the job text, questions, people" style={styles.notes} />
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 }, notes: { minHeight: 90, textAlignVertical: 'top', paddingTop: spacing.md } });
