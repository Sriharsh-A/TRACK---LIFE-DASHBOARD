import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Choice, NumberStepper, ProgressBar, Row, Screen, TextField, colors, spacing } from '@/ui';
import { useTable } from '@/data/queryClient';
import { dateKey } from '@/features/fitness/domain/dates';
import { goBack, useAction } from '@/features/career/actions';
import { SKILL_NAME, SKILL_SLUGS } from '@/features/career/domain/curriculum';
import { suggestApplyFrom } from '@/features/career/domain/planner';
import { initialForm, readAll, readDay, readStep, showDay, STEPS, typeDay, type SetupForm, type SetupStep } from '@/features/career/domain/setup';
import type { CareerGoal, CareerProfile, SkillRow } from '@/features/career/domain/types';
import { saveSetup } from '@/features/career/repo';

const TITLE: Record<SetupStep, string> = { goals: 'When do you want to start?', time: 'How much time do you have?', skills: 'What do you know already?', applying: 'When will you apply?' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LEVELS = [[0, 'New to me'], [1, 'Seen it'], [2, 'Basics'], [3, 'Use it often'], [4, 'Could teach it']] as const;

export default function CareerSetup() {
  const { step } = useLocalSearchParams<{ step?: string }>();
  const profile = useTable<CareerProfile>('career_profiles');
  const goals = useTable<CareerGoal>('career_goals');
  const skills = useTable<SkillRow>('skills');
  if (!profile.data || !goals.data || !skills.data) return <View style={styles.center}><ActivityIndicator color={colors.textPrimary} /></View>;
  return <Setup only={STEPS.find((s) => s === step) ?? null} first={initialForm(profile.data[0] ?? null, goals.data, skills.data)} />;
}

function Setup({ only, first }: { only: SetupStep | null; first: SetupForm }) {
  const [form, setForm] = useState(first);
  const [index, setIndex] = useState(only ? STEPS.indexOf(only) : 0);
  /** One field for all weekdays, until they differ. */
  const [each, setEach] = useState(() => first.hours.slice(1, 6).some((h) => h !== first.hours[1]));
  const { error, setError, busy, run } = useAction();
  const today = dateKey();
  const step = STEPS[index]!;
  const change = (patch: Partial<SetupForm>) => setForm((f) => ({ ...f, ...patch }));
  const total = form.hours.reduce((t, h) => t + (Number(h.replace(',', '.')) || 0), 0);

  const next = () => {
    const r = readStep(step, form, today);
    if (r.problem !== null) return setError(r.problem);
    setError(null);
    if (only) return void run(() => saveSetup(r.values), goBack);
    if (index < STEPS.length - 1) return setIndex(index + 1);
    const all = readAll(form, today);
    if (all.step) {
      setIndex(STEPS.indexOf(all.step));
      return setError(all.problem);
    }
    void run(() => saveSetup(all.values), goBack);
  };

  return (
    <Screen
      back={only !== null || index === 0} home="/career" withTabBar={false}
      eyebrow={only ? 'CAREER PLAN' : `STEP ${index + 1} OF ${STEPS.length}`}
      title={TITLE[step]}
      footer={
        <>
          {error ? <AppText tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
          <View style={styles.row}>
            {!only && index > 0 ? <Button label="Back" variant="secondary" disabled={busy} onPress={() => { setError(null); setIndex(index - 1); }} style={styles.flex} /> : null}
            <Button label={only ? 'Save' : index === STEPS.length - 1 ? 'Create my plan' : 'Next'} loading={busy} onPress={next} style={styles.flex} />
          </View>
        </>
      }
    >
      {only ? null : <ProgressBar progress={index / STEPS.length} label="Setup progress" />}
      {step === 'goals' ? (
        <>
          <DayField label="Internship, latest start" value={form.internship} onChange={(internship) => change({ internship })} />
          <DayField label="Full-time job, latest start" value={form.job} onChange={(job) => change({ job })} />
          <AppText tone="secondary">One date is enough. Excel, SQL, Power BI, one strong project and your resume come first. Python, Pandas and statistics follow for the job.</AppText>
          <AppText variant="caption" tone="secondary">Your dates stay in your own database. They are targets, not promises.</AppText>
        </>
      ) : null}
      {step === 'time' ? (
        <>
          <AppText tone="secondary">Study time on a normal week, in hours. Be honest: a plan you keep beats a plan that looks good. 0.5 is half an hour.</AppText>
          <View style={styles.gap}>{(each ? [[1], [2], [3], [4], [5], [6], [0]] : [[1, 2, 3, 4, 5], [6], [0]]).map((days) => (
            <NumberStepper key={days[0]} label={days.length > 1 ? 'Monday to Friday, each day' : DAYS[days[0]!]!} text={form.hours[days[0]!]!} step={0.5} max={16} onText={(t) => change({ hours: form.hours.map((h, i) => (days.includes(i) ? t : h)) })} />
          ))}</View>
          {each ? null : <Button label="My weekdays differ" variant="secondary" onPress={() => setEach(true)} />}
          <AppText variant="heading">{Math.round(total * 10) / 10} hours a week</AppText>
          {total > 45 ? <AppText tone="warning">That is more than a full-time job. Leave room for rest, classes and training.</AppText> : null}
        </>
      ) : null}
      {step === 'skills' ? (
        <>
          <AppText tone="secondary">A first guess is fine. From “Use it often” on, TRACK skips the lessons and only plans short checks. If you know parts of a skill, take its skill test in the roadmap later.</AppText>
          {SKILL_SLUGS.map((s) => <Choice key={s} label={SKILL_NAME[s]} options={LEVELS} value={form.levels[s]} onChange={(v) => change({ levels: { ...form.levels, [s]: v } })} />)}
        </>
      ) : null}
      {step === 'applying' ? (
        <>
          <AppText tone="secondary">Applications run beside learning. You do not have to finish the course first: most learning comes from real job texts and first interviews.</AppText>
          <DayField label="Start applying on" value={form.applyFrom} onChange={(applyFrom) => change({ applyFrom })} placeholder={showDay(suggestApplyFrom(today, readDay(form.internship) ?? readDay(form.job)))} />
          <AppText variant="caption" tone="secondary">Leave it empty to use the suggested date.</AppText>
          <NumberStepper label="Applications a week" text={String(form.weekly)} step={1} max={50} onText={(t) => change({ weekly: Math.min(50, Math.round(Number(t.replace(/\D/g, '')) || 0)) })} />
          {only ? null : (
            <Card>
              <Row label="Internship" value={form.internship || 'Not set'} />
              <Row label="Full-time job" value={form.job || 'Not set'} />
              <Row label="Study time" value={`${Math.round(total * 10) / 10} h a week`} last />
            </Card>
          )}
        </>
      ) : null}
    </Screen>
  );
}

function DayField({ label, value, onChange, placeholder = 'Day/month/year' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <TextField label={label} value={value} onChangeText={(t) => onChange(typeDay(t, value))} placeholder={placeholder} keyboardType="numbers-and-punctuation" maxLength={10} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  gap: { gap: spacing.lg },
});
