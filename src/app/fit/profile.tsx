import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { AppText, GlassCard, Icon, Row, Screen, colors } from '@/ui';
import { LimitationsEditor, STEP_TITLE } from '@/features/fitness/components/SetupSteps';
import { STEPS, type SetupStep } from '@/features/fitness/domain/setup';
import { cmToFeet, formatWeight, toDisplayWeight } from '@/features/fitness/domain/units';
import { ACTIVITY, DAYS, DIETS, EQUIPMENT, GOALS, LEVELS, MODES, labelOf, message } from '@/features/fitness/labels';
import { addLimitation, endLimitation } from '@/features/fitness/repo';
import { useFitness } from '@/features/fitness/useFitness';

export default function FitnessProfileScreen() {
  const { fitness: f, profile, limitations, unit } = useFitness();
  const [error, setError] = useState<string | null>(null);
  if (!f) return <Screen back title="Fitness profile"><AppText tone="secondary">Finish the setup on the Fitness tab first.</AppText></Screen>;
  const feet = f.height_cm ? cmToFeet(f.height_cm) : null;
  const height = !f.height_cm ? 'No height' : unit === 'metric' ? `${f.height_cm} cm` : `${feet!.feet} ft ${feet!.inches} in`;
  const detail: Record<Exclude<SetupStep, 'limitations'>, string> = {
    about: [profile?.date_of_birth, profile?.country].filter(Boolean).join(' · '),
    body: `${height} · ${f.target_weight_kg ? `Target ${formatWeight(f.target_weight_kg, unit)}` : 'No target weight'} · ${labelOf(ACTIVITY, f.activity_level)}`,
    goals: `${f.goals.map((g) => labelOf(GOALS, g)).join(', ')} · ${labelOf(LEVELS, f.fitness_level)}`,
    training: `${labelOf(MODES, f.training_mode)} · ${f.preferred_minutes} min · ${DAYS.filter(([d]) => f.workout_days.includes(d)).map(([, l]) => l).join(' ')}`,
    equipment: `${f.equipment.map((e) => labelOf(EQUIPMENT, e)).join(', ') || 'None'}${f.dumbbell_weights_kg.length ? ` · ${f.dumbbell_weights_kg.map((w) => toDisplayWeight(w, unit)).join(', ')} ${unit === 'metric' ? 'kg' : 'lb'}` : ''}`,
    lifestyle: `${f.daily_step_target.toLocaleString('en-IN')} steps · ${labelOf(DIETS, f.diet_preferences[0])}`,
  };
  const attempt = (p: Promise<void>) => void p.then(() => setError(null), (e) => setError(message(e)));
  const healed = (id: string) =>
    Alert.alert('Is it healed?', 'TRACK can plan exercises that load it again.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Healed', onPress: () => attempt(endLimitation(id)) },
    ]);
  const steps = STEPS.filter((s): s is keyof typeof detail => s !== 'limitations');
  return (
    <Screen back eyebrow="FITNESS" title="Your profile">
      <GlassCard>
        {steps.map((s, i) => (
          <Row key={s} label={STEP_TITLE[s]} detail={detail[s]} last={i === steps.length - 1} onPress={() => router.push({ pathname: '/fit/setup', params: { step: s } })} trailing={<Icon name="next" size={18} color={colors.textSecondary} />} />
        ))}
      </GlassCard>
      <AppText variant="heading">{STEP_TITLE.limitations}</AppText>
      <LimitationsEditor list={limitations} add={(l) => attempt(addLimitation(l))} remove={(i) => healed(limitations[i]!.id)} removeLabel="Healed" />
      {error ? <AppText tone="danger">{error}</AppText> : null}
    </Screen>
  );
}
