import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, ProgressBar, Row, Screen, colors, spacing } from '@/ui';
import { SetupStepFields, STEP_TITLE } from '@/features/fitness/components/SetupSteps';
import { initialForm, readAll, readStep, STEPS, type SetupStep } from '@/features/fitness/domain/setup';
import { completeSetup, ensurePlan, logBody, saveFitness, saveProfile, type SetupInput } from '@/features/fitness/repo';
import { DAYS, GOALS, MODES, labelOf, message } from '@/features/fitness/labels';
import { useFitness, type FitnessData } from '@/features/fitness/useFitness';

/** First-time setup, or with ?step=… one section opened again for editing. */
export default function SetupScreen() {
  const { step } = useLocalSearchParams<{ step?: SetupStep }>();
  const data = useFitness();
  if (data.loading) return <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>;
  // Mounted only after loading, so the form starts from the saved values.
  return <Setup data={data} only={step && STEPS.includes(step) ? step : null} />;
}

function Setup({ data, only }: { data: FitnessData; only: SetupStep | null }) {
  const [form, setForm] = useState(() => initialForm(data.profile, data.fitness, data.current?.kg ?? null));
  const [index, setIndex] = useState(only ? STEPS.indexOf(only) : 0);
  const [problem, setProblem] = useState<string | null>(null);
  const [draft, setDraft] = useState(false);
  const [busy, setBusy] = useState(false);
  const review = index === STEPS.length;
  const step = STEPS[Math.min(index, STEPS.length - 1)]!;

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
      if (router.canGoBack()) router.back();
      else router.replace('/fitness');
    } catch (e) {
      setProblem(message(e));
      setBusy(false);
    }
  };
  /** Leaving with a half-entered limitation would drop it without a word, and plan exercises that load it. */
  const unfinished = () => {
    if (draft) setProblem('Tap "Add limitation" to keep what you entered, or "Cancel" to drop it.');
    return draft;
  };
  const next = () => {
    if (unfinished()) return;
    if (review) {
      const all = readAll(form, data.today);
      if (all.step) {
        setIndex(STEPS.indexOf(all.step));
        return setProblem(all.problem);
      }
      return void run(() => completeSetup({ ...all.values, limitations: form.limitations } as SetupInput).then(() => ensurePlan()));
    }
    const r = readStep(step, form, data.today);
    if (r.problem !== null) return setProblem(r.problem);
    setProblem(null);
    if (!only) return setIndex(index + 1);
    void run(async () => {
      if (r.values.profile) await saveProfile(r.values.profile);
      if (r.values.weightKg && !data.current) await logBody(data.today, { weight_kg: r.values.weightKg });
      if (r.values.fitness) await saveFitness(r.values.fitness);
    });
  };
  const back = () => {
    if (unfinished()) return;
    setProblem(null);
    setIndex(index - 1);
  };

  return (
    <Screen
      back={only !== null || index === 0}
      withTabBar={false}
      eyebrow={only ? 'FITNESS PROFILE' : review ? 'ALMOST DONE' : `STEP ${index + 1} OF ${STEPS.length}`}
      title={review ? 'Check and finish' : STEP_TITLE[step]}
      footer={
        <>
          {problem ? <AppText tone="danger" accessibilityLiveRegion="polite">{problem}</AppText> : null}
          <View style={styles.row}>
            {!only && index > 0 ? <Button label="Back" variant="secondary" onPress={back} disabled={busy} style={styles.flex} /> : null}
            <Button label={only ? 'Save' : review ? 'Finish setup' : 'Next'} onPress={next} loading={busy} style={styles.flex} />
          </View>
        </>
      }
    >
      {!only ? <ProgressBar progress={index / STEPS.length} label="Setup progress" /> : null}
      {review ? (
        <Card>
          <Row label="Weight" value={`${form.weight} ${form.unit === 'metric' ? 'kg' : 'lb'}${form.target ? ` → ${form.target}` : ''}`} />
          <Row label="Goals" detail={form.goals.map((g) => labelOf(GOALS, g)).join(', ')} />
          <Row label="Workouts" detail={`${labelOf(MODES, form.mode)}, ${form.minutes} min, ${DAYS.filter(([d]) => form.days.includes(d)).map(([, l]) => l).join(' ')}`} />
          <Row label="Health check" value={form.health?.length ? `${form.health.length} noted` : 'Nothing noted'} />
          <Row label="Limitations" value={form.limitations.length ? String(form.limitations.length) : 'None'} last />
          <AppText variant="caption" tone="muted">You can change all of this later. TRACK gives general fitness guidance, not medical advice. Stop if something hurts.</AppText>
        </Card>
      ) : (
        <SetupStepFields step={step} form={form} editing={only !== null && data.current !== null} replace={setForm} onDraft={setDraft} change={(patch) => setForm((f) => ({ ...f, ...patch }))} />
      )}
      {!only && index === 0 ? <AppText variant="caption" tone="muted">Saved on this phone, encrypted, and synced to your private database.</AppText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
