import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, Icon, MultiChoice, ProgressBar, Row, Screen, Section, colors, spacing } from '@/ui';
import { LimitationsEditor, STEP_TITLE } from '@/features/fitness/components/SetupSteps';
import { exerciseById } from '@/features/fitness/domain/exercises';
import { BODY_AREAS, blockedBy, STRESS_TAGS, type StressTag } from '@/features/fitness/domain/limitations';
import { weekPlan, planContext } from '@/features/fitness/domain/planner';
import { needsClearance, STEPS, type SetupStep } from '@/features/fitness/domain/setup';
import type { Limitation } from '@/features/fitness/domain/types';
import { cmToFeet, formatWeight, toDisplayLoad } from '@/features/fitness/domain/units';
import { ACTIVITY, DAYS, DIETS, EQUIPMENT, GOALS, LEVELS, MODES, STAGE, labelOf, message } from '@/features/fitness/labels';
import { addLimitation, clearMovements, endLimitation, resolvePain } from '@/features/fitness/repo';
import { useFitness } from '@/features/fitness/useFitness';

export default function FitnessProfileScreen() {
  const { fitness: f, profile, limitations, unit, training } = useFitness();
  const [error, setError] = useState<string | null>(null);
  if (!f) return <Screen back title="Fitness profile"><AppText tone="secondary">Finish the setup on the Fitness tab first.</AppText></Screen>;
  const feet = f.height_cm ? cmToFeet(f.height_cm) : null;
  const height = !f.height_cm ? 'No height' : unit === 'metric' ? `${f.height_cm} cm` : `${feet!.feet} ft ${feet!.inches} in`;
  const detail: Record<Exclude<SetupStep, 'limitations'>, string> = {
    about: [profile?.date_of_birth, profile?.country].filter(Boolean).join(' · '),
    body: `${height} · ${f.target_weight_kg ? `Target ${formatWeight(f.target_weight_kg, unit)}` : 'No target weight'} · ${labelOf(ACTIVITY, f.activity_level)}`,
    health: !f.health_flags ? 'Not answered yet' : !f.health_flags.length ? 'Nothing noted' : `${f.health_flags.length} noted${needsClearance(f.health_flags) ? (f.health_cleared_on ? ` · Cleared by a doctor, ${f.health_cleared_on}` : ' · Waiting for a doctor’s clearance') : ''}`,
    ability: Object.keys(f.ability ?? {}).length ? `${Object.keys(f.ability ?? {}).length} of 7 answered` : 'Not answered yet, so TRACK starts easy',
    goals: `${f.goals.map((g) => labelOf(GOALS, g)).join(', ')} · Started as ${labelOf(LEVELS, f.fitness_level).toLowerCase()}`,
    training: `${labelOf(MODES, f.training_mode)} · ${f.preferred_minutes} min · ${DAYS.filter(([d]) => f.workout_days.includes(d)).map(([, l]) => l).join(' ')}`,
    equipment: `${f.equipment.map((e) => labelOf(EQUIPMENT, e)).join(', ') || 'None'}${f.dumbbell_weights_kg.length ? ` · ${f.dumbbell_weights_kg.map((w) => toDisplayLoad(w, unit)).join(', ')} ${unit === 'metric' ? 'kg' : 'lb'}` : ''}`,
    lifestyle: `${f.daily_step_target.toLocaleString('en-IN')} steps · ${labelOf(DIETS, f.diet_preferences[0])}`,
  };
  const attempt = (p: Promise<void>) => void p.then(() => setError(null), (e) => setError(message(e)));
  const healed = (id: string) =>
    Alert.alert('Is it healed?', 'TRACK can plan exercises that load it again.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Healed', onPress: () => attempt(endLimitation(id)) },
    ]);
  const fine = (id: string, name: string) =>
    Alert.alert(`${name} is fine again?`, 'TRACK may plan it again, starting lighter. If the pain comes back, stop and see a professional.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'It is fine', onPress: () => attempt(resolvePain(id)) },
    ]);
  const hurt = [...(training?.hurt ?? [])].flatMap((id) => exerciseById.get(id) ?? []);
  const state = training?.state;
  const week = training ? weekPlan(planContext(f, limitations, {}, training)) : null;
  const steps = STEPS.filter((s): s is keyof typeof detail => s !== 'limitations');
  return (
    <Screen back eyebrow="FITNESS" title="Your profile">
      <Card>
        {steps.map((s, i) => (
          <Row key={s} label={STEP_TITLE[s]} detail={detail[s]} last={i === steps.length - 1} onPress={() => router.push({ pathname: '/fit/setup', params: { step: s } })} trailing={<Icon name="next" size={18} color={colors.textSecondary} />} />
        ))}
      </Card>
      {state && week ? (
        <Section title="Where you are now" note={labelOf(LEVELS, state.level)}>
          <View style={styles.gap}>
            <AppText variant="title">{STAGE[state.stage]}</AppText>
            <AppText tone="secondary">{state.reason}</AppText>
            {state.needed ? <ProgressBar progress={state.good / state.needed} label="Good workouts until the next step" /> : null}
            <AppText variant="caption" tone="secondary">
              {state.needed ? `${Math.min(state.good, state.needed)} of ${state.needed} good workouts until the next step. Weeks alone do not count. ` : ''}
              Now {week.hard.length} hard {week.hard.length === 1 ? 'day' : 'days'} a week.
            </AppText>
          </View>
        </Section>
      ) : null}
      {hurt.length ? (
        <Section title="Left out because it hurt">
          <View>
            {hurt.map((e, i) => <Row key={e.id} label={e.name} last={i === hurt.length - 1} right={<Button label="Fine again" variant="ghost" onPress={() => fine(e.id, e.name)} />} />)}
          </View>
        </Section>
      ) : null}
      <AppText variant="heading">{STEP_TITLE.limitations}</AppText>
      <LimitationsEditor list={limitations} add={(l) => attempt(addLimitation(l))} remove={(i) => healed(limitations[i]!.id)} removeLabel="Healed" />
      {limitations.map((l) => <Clearance key={`${l.id}-${(l.cleared_tags ?? []).join()}`} limitation={l} save={(tags) => attempt(clearMovements(l.id, tags))} />)}
      {error ? <AppText tone="danger">{error}</AppText> : null}
    </Screen>
  );
}

/** Allow single movements again, only after a professional said so. The rest of the limitation stays. */
function Clearance({ limitation: l, save }: { limitation: Limitation; save: (tags: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const saved = l.cleared_on ? (l.cleared_tags ?? []) : [];
  const [tags, setTags] = useState<string[]>(saved);
  const area = labelOf(BODY_AREAS.map((a) => [a.id, a.label] as const), l.body_area);
  const changed = tags.length !== saved.length || tags.some((t) => !saved.includes(t));
  const confirm = () => {
    if (!tags.some((t) => !saved.includes(t))) return save(tags); // only taking permission back
    Alert.alert('Did a professional allow this?', 'Confirm only if a doctor or physiotherapist told you these movements are fine for you. TRACK cannot judge that.', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes, they did', onPress: () => save(tags) },
    ]);
  };
  return (
    <Section title={`${area}: allowed again`} note={saved.length ? `${saved.length} allowed` : 'None'} onPress={() => setOpen(!open)} hint="Shows the movements a professional can allow">
      {open ? (
        <View style={styles.gap}>
          <MultiChoice label="A doctor or physiotherapist allowed me" value={tags} options={blockedBy(l).map((t) => [t, STRESS_TAGS[t as StressTag] ?? t] as const)} onChange={setTags} />
          <Button label="Save" variant="secondary" disabled={!changed} onPress={confirm} />
        </View>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md } });
