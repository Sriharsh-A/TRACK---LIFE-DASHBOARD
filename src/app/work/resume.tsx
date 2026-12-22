import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Choice, ProgressBar, Row, Screen, Section, TextField, spacing } from '@/ui';
import { shortDate } from '@/features/fitness/domain/dates';
import { confirm, openLink, useAction } from '@/features/career/actions';
import { Links, Tick, WithCareer } from '@/features/career/components/parts';
import { cleanUrl } from '@/features/career/domain/applications';
import { CERT_IDEAS, RESUME_CHECKS } from '@/features/career/domain/readiness';
import { resource } from '@/features/career/domain/resources';
import { readDay, showDay, typeDay } from '@/features/career/domain/setup';
import type { Certification, Resume } from '@/features/career/domain/types';
import { addResume, deleteCert, deleteResume, saveCert, saveResume, useResume as markCurrent } from '@/features/career/repo';
import type { Career } from '@/features/career/useCareer';

export default function ResumeScreen() {
  return <WithCareer title="Resume">{(c) => <Content c={c} />}</WithCareer>;
}

function Content({ c: { data } }: { c: Career }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [cert, setCert] = useState<Partial<Certification> | null>(null);
  const { error, run } = useAction();
  const current = data.resumes.find((r) => r.is_current);
  const old = data.resumes.filter((r) => !r.is_current);
  const lines = data.projects.filter((p) => p.resume_line);
  const checked = current ? RESUME_CHECKS.filter(([k]) => current.checks.includes(k)).length : 0;
  const toggle = (k: string) => void run(() => saveResume(current!.id, { checks: current!.checks.includes(k) ? current!.checks.filter((x) => x !== k) : [...current!.checks, k] }));
  return (
    <Screen back home="/career" title="Resume">
      {error ? <AppText tone="danger">{error}</AppText> : null}
      {current ? (
        <Section title={current.version_label} note={`${checked} of ${RESUME_CHECKS.length} checked`}>
          {current.target_role ? <AppText tone="secondary">For {current.target_role}</AppText> : null}
          <ProgressBar progress={checked / RESUME_CHECKS.length} label="Resume checklist" />
          <View>{RESUME_CHECKS.map(([k, label]) => <Tick key={k} label={label} on={current.checks.includes(k)} onPress={() => toggle(k)} />)}</View>
          {current.notes ? <AppText selectable>{current.notes}</AppText> : null}
          {current.link ? <Button label="Open the file" variant="secondary" onPress={() => openLink(current.link!)} /> : null}
          {editing === current.id ? <ResumeForm row={current} done={() => setEditing(null)} /> : <Button label="Edit this version" variant="ghost" onPress={() => setEditing(current.id)} />}
        </Section>
      ) : <AppText tone="secondary">Keep every version here, so you know which one you sent where. TRACK stores the link to your file, not the file itself.</AppText>}
      {editing === 'new' ? <ResumeForm row={null} done={() => setEditing(null)} /> : <Button label={current ? 'Add a new version' : 'Add your resume'} variant={current ? 'secondary' : 'primary'} onPress={() => setEditing('new')} />}
      {lines.length ? <Section title="Lines from your projects"><View>{lines.map((p, i) => <Row key={p.id} label={p.resume_line!} detail={p.title} last={i === lines.length - 1} />)}</View></Section> : null}
      {old.length ? (
        <Section title="Older versions">
          {old.map((r) => (
            <Card key={r.id}><View style={styles.gap}>
              <AppText variant="heading">{r.version_label}</AppText>
              {r.target_role ? <AppText tone="secondary">For {r.target_role}</AppText> : null}
              {r.link ? <Button label="Open the file" variant="secondary" onPress={() => openLink(r.link!)} /> : null}
              <View style={styles.row}>
                <Button label="Use this one" variant="secondary" onPress={() => void run(() => markCurrent(r.id))} style={styles.flex} />
                <Button label="Delete" variant="danger" onPress={() => confirm(`Delete ${r.version_label}?`, 'Applications that used it stay.', 'Delete', () => void run(() => deleteResume(r.id)))} style={styles.flex} />
              </View>
            </View></Card>
          ))}
        </Section>
      ) : null}
      <Section title="Guide"><Links keys={['resumeGuide']} title="Opens in your browser" /></Section>

      <Section title="Certificates">
        <AppText tone="secondary">A certificate can open a door. Projects and a passed test show that you can do the work.</AppText>
        {data.certifications.length ? <View>{data.certifications.map((x, i) => <Row key={x.id} label={x.name} detail={[x.provider, x.status === 'earned' && x.earned_on ? `Earned ${shortDate(x.earned_on)}` : x.target_on ? `Target ${shortDate(x.target_on)}` : null].filter(Boolean).join(' · ')} value={STATUS.find(([s]) => s === x.status)![1]} last={i === data.certifications.length - 1} onPress={() => setCert(x)} />)}</View> : null}
        {cert ? <CertForm key={cert.id ?? cert.name ?? 'new'} row={cert} done={() => setCert(null)} /> : <Button label="Add a certificate" variant="secondary" onPress={() => setCert({})} />}
        <View>
          <AppText variant="label" tone="secondary">Worth a look</AppText>
          {CERT_IDEAS.filter((i) => !data.certifications.some((x) => x.name === i.name)).map((i, n, all) => <Row key={i.name} label={i.name} detail={`${i.provider}. ${i.note}`} last={n === all.length - 1} onPress={() => setCert({ name: i.name, provider: i.provider, url: resource(i.link).url })} hint="Adds it to your list" />)}
        </View>
      </Section>
    </Screen>
  );
}

function ResumeForm({ row, done }: { row: Resume | null; done: () => void }) {
  const [f, setF] = useState({ version_label: row?.version_label ?? '', target_role: row?.target_role ?? '', link: row?.link ?? '', notes: row?.notes ?? '' });
  const { error, setError, busy, run } = useAction();
  const field = (k: keyof typeof f) => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: v }) });
  const save = () => {
    const link = cleanUrl(f.link);
    if (!f.version_label.trim()) return setError('Give this version a name.');
    if (link === 'bad') return setError('The link is not complete.');
    const input = { version_label: f.version_label.trim(), target_role: f.target_role.trim() || null, link, notes: f.notes.trim() || null };
    void run(() => (row ? saveResume(row.id, input) : addResume(input)), done);
  };
  return (
    <Card raised><View style={styles.gap}>
      <TextField label="Name of this version" {...field('version_label')} placeholder="Analyst v1" maxLength={80} />
      <TextField label="Role it is made for" {...field('target_role')} maxLength={120} />
      <TextField label="Link to the file" {...field('link')} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={1000} />
      <TextField label="What changed" {...field('notes')} multiline maxLength={2000} />
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <View style={styles.row}><Button label="Cancel" variant="secondary" onPress={done} style={styles.flex} /><Button label="Save" loading={busy} onPress={save} style={styles.flex} /></View>
    </View></Card>
  );
}

const STATUS = [['planned', 'Planned'], ['in_progress', 'Working on it'], ['earned', 'Earned']] as const;
function CertForm({ row, done }: { row: Partial<Certification>; done: () => void }) {
  const [f, setF] = useState({ name: row.name ?? '', provider: row.provider ?? '', url: row.url ?? '', target: showDay(row.target_on), earned: showDay(row.earned_on), expires: showDay(row.expires_on) });
  const [status, setStatus] = useState<Certification['status']>(row.status ?? 'planned');
  const { error, setError, busy, run } = useAction();
  const field = (k: 'name' | 'provider' | 'url') => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: v }) });
  const day = (k: 'target' | 'earned' | 'expires') => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: typeDay(v, f[k]) }), placeholder: 'Day/month/year', keyboardType: 'numbers-and-punctuation' as const, maxLength: 10 });
  const save = () => {
    const url = cleanUrl(f.url);
    const [target_on, earned_on, expires_on] = [readDay(f.target), readDay(f.earned), readDay(f.expires)];
    if (!f.name.trim()) return setError('Enter the name of the certificate.');
    if (url === 'bad') return setError('The link is not complete.');
    if ((f.target.trim() && !target_on) || (f.earned.trim() && !earned_on) || (f.expires.trim() && !expires_on)) return setError('Write dates as day/month/year.');
    if (status === 'earned' && !earned_on) return setError('Enter the day you earned it.');
    if (earned_on && expires_on && expires_on < earned_on) return setError('It cannot expire before you earned it.');
    void run(() => saveCert(row.id ?? null, { name: f.name.trim(), provider: f.provider.trim() || null, url, status, target_on, earned_on, expires_on }), done);
  };
  return (
    <Card raised><View style={styles.gap}>
      <TextField label="Certificate" {...field('name')} maxLength={160} />
      <TextField label="Provider" {...field('provider')} maxLength={120} />
      <Choice label="Status" options={STATUS} value={status} onChange={setStatus} />
      {status === 'earned' ? <><TextField label="Earned on" {...day('earned')} /><TextField label="Valid until (optional)" {...day('expires')} /></> : <TextField label="Target day (optional)" {...day('target')} />}
      <TextField label="Link" {...field('url')} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={1000} />
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <View style={styles.row}><Button label="Cancel" variant="secondary" onPress={done} style={styles.flex} /><Button label="Save" loading={busy} onPress={save} style={styles.flex} /></View>
      {row.id && row.url ? <Button label="Open the link" variant="ghost" onPress={() => openLink(row.url!)} /> : null}
      {row.id ? <Button label="Delete" variant="ghost" onPress={() => confirm(`Delete ${row.name}?`, 'It leaves your list.', 'Delete', () => void run(() => deleteCert(row.id!), done))} /> : null}
    </View></Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 } });
