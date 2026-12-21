import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Choice, GlassCard, MultiChoice, Row, TextField, spacing } from '@/ui';
import { BODY_AREAS, limitationProblem, STRESS_TAGS, type StressTag } from '../domain/limitations';
import { switchUnit, type SetupForm, type SetupStep } from '../domain/setup';
import type { Limitation, Severity } from '../domain/types';
import { ACTIVITY, DAYS, DIETS, EQUIPMENT, GOALS, LEVELS, MODES, SEVERITIES, SPLITS, labelOf } from '../labels';

export const STEP_TITLE: Record<SetupStep, string> = {
  about: 'About you', body: 'Your body', goals: 'Your goals', training: 'Your training', equipment: 'Your equipment', lifestyle: 'Steps and food', limitations: 'Injuries and limits',
};

interface Props {
  step: SetupStep;
  form: SetupForm;
  change: (patch: Partial<SetupForm>) => void;
  replace: (form: SetupForm) => void;
  /** Editing later: the current weight is logged on the Weight screen instead. */
  editing: boolean;
  /** A limitation is being entered but not added yet. */
  onDraft: (open: boolean) => void;
}

export function SetupStepFields({ step, form, change, replace, editing, onDraft }: Props) {
  const imperial = form.unit === 'imperial';
  const w = imperial ? 'lb' : 'kg';
  const units = <Choice label="Units" value={form.unit} options={[['metric', 'kg, cm'], ['imperial', 'lb, ft']] as const} onChange={(u) => replace(switchUnit(form, u))} />;
  switch (step) {
    case 'about':
      return (
        <GlassCard><View style={styles.gap}>
          <AppText variant="label" tone="secondary">Date of birth</AppText>
          <View style={styles.row}>
            <View style={styles.flex}><TextField label="Day" value={form.day} onChangeText={(day) => change({ day })} keyboardType="number-pad" maxLength={2} /></View>
            <View style={styles.flex}><TextField label="Month" value={form.month} onChangeText={(month) => change({ month })} keyboardType="number-pad" maxLength={2} /></View>
            <View style={styles.wide}><TextField label="Year" value={form.year} onChangeText={(year) => change({ year })} keyboardType="number-pad" maxLength={4} /></View>
          </View>
          <TextField label="Country" value={form.country} onChangeText={(country) => change({ country })} autoCapitalize="words" maxLength={60} />
          <Choice label="Sex (optional, sharpens the calorie estimate)" value={form.sex ?? 'none'} options={[['male', 'Male'], ['female', 'Female'], ['none', 'Prefer not to say']] as const} onChange={(v) => change({ sex: v === 'none' ? null : v })} />
          {units}
        </View></GlassCard>
      );
    case 'body':
      return (
        <GlassCard><View style={styles.gap}>
          {units}
          {imperial ? (
            <View style={styles.row}>
              <View style={styles.flex}><TextField label="Height (ft)" value={form.feet} onChangeText={(feet) => change({ feet })} keyboardType="number-pad" maxLength={1} /></View>
              <View style={styles.flex}><TextField label="Inches" value={form.inches} onChangeText={(inches) => change({ inches })} keyboardType="decimal-pad" maxLength={4} /></View>
            </View>
          ) : <TextField label="Height (cm)" value={form.cm} onChangeText={(cm) => change({ cm })} keyboardType="decimal-pad" maxLength={5} />}
          {editing ? null : <TextField label={`Current weight (${w})`} value={form.weight} onChangeText={(weight) => change({ weight })} keyboardType="decimal-pad" maxLength={6} />}
          <TextField label={`Target weight (${w}), empty to keep steady`} value={form.target} onChangeText={(target) => change({ target })} keyboardType="decimal-pad" maxLength={6} />
          <Choice label="A normal day, without workouts" value={form.activity} options={ACTIVITY} onChange={(activity) => change({ activity })} />
        </View></GlassCard>
      );
    case 'goals':
      return (
        <GlassCard><View style={styles.gap}>
          <MultiChoice label="What do you want?" value={form.goals} options={GOALS} onChange={(goals) => change({ goals })} />
          <Choice label="Training experience" value={form.level} options={LEVELS} onChange={(level) => change({ level })} />
          <AppText variant="caption" tone="muted">Beginner: under 6 months of regular training. Advanced: several years.</AppText>
        </View></GlassCard>
      );
    case 'training':
      return (
        <GlassCard><View style={styles.gap}>
          <Choice label="Where do you train?" value={form.location} options={[['home', 'At home'], ['gym', 'At a gym'], ['both', 'Both']] as const} onChange={(location) => change({ location, mode: form.mode ?? (location === 'gym' ? 'gym' : 'home') })} />
          <Choice label="Plan these workouts" value={form.mode} options={MODES} onChange={(mode) => change({ mode })} />
          <MultiChoice label="Workout days" value={form.days} options={DAYS} onChange={(days) => change({ days })} />
          <TextField label="Minutes per workout" value={form.minutes} onChangeText={(minutes) => change({ minutes })} keyboardType="number-pad" maxLength={3} />
          <Choice label="How to split the week" value={form.split} options={SPLITS} onChange={(split) => change({ split })} />
          <AppText variant="caption" tone="muted">Recovery days are added when training days follow each other closely.</AppText>
        </View></GlassCard>
      );
    case 'equipment':
      return (
        <GlassCard><View style={styles.gap}>
          <MultiChoice label="What do you have at home?" value={form.equipment} options={EQUIPMENT} onChange={(equipment) => change({ equipment })} />
          {form.equipment.includes('dumbbells') ? (
            <TextField label={`Weight of each dumbbell (${w})`} placeholder={imperial ? '10, 15, 25' : '5, 7.5, 10'} value={form.dumbbells} onChangeText={(dumbbells) => change({ dumbbells })} keyboardType="numbers-and-punctuation" />
          ) : null}
          <Choice label="Space to move" value={form.space} options={[['compact', 'A mat'], ['standard', 'A small room'], ['large', 'Plenty']] as const} onChange={(space) => change({ space })} />
          <AppText variant="caption" tone="muted">Gym workouts assume a full gym. Nothing selected means bodyweight exercises.</AppText>
        </View></GlassCard>
      );
    case 'lifestyle':
      return (
        <GlassCard><View style={styles.gap}>
          <TextField label="Daily step goal" value={form.steps} onChangeText={(steps) => change({ steps })} keyboardType="number-pad" maxLength={5} />
          <Choice label="What do you eat?" value={form.diet[0] ?? null} options={DIETS} onChange={(d) => change({ diet: [d] })} />
        </View></GlassCard>
      );
    case 'limitations':
      return <LimitationsEditor list={form.limitations} add={(l) => change({ limitations: [...form.limitations, l] })} remove={(i) => change({ limitations: form.limitations.filter((_, n) => n !== i) })} removeLabel="Remove" onDraft={onDraft} />;
  }
}

type Draft = Omit<Limitation, 'id' | 'active'>;
export function LimitationsEditor({ list, add, remove, removeLabel, onDraft }: { list: Draft[]; add: (l: Draft) => void; remove: (index: number) => void; removeLabel: string; onDraft?: (open: boolean) => void }) {
  const [area, setArea] = useState<string | null>(null);
  const [severity, setSeverity] = useState<Severity>('moderate');
  const [tags, setTags] = useState<StressTag[]>([]);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const choose = (id: string) => {
    setArea(id);
    onDraft?.(true);
    setTags(BODY_AREAS.find((a) => a.id === id)?.avoid ?? []);
    setProblem(null);
  };
  const save = () => {
    const issue = limitationProblem(area ?? '', tags);
    if (issue) return setProblem(issue);
    add({ body_area: area!, severity, avoid_tags: tags, description: note.trim() || null });
    close();
  };
  const close = () => {
    setArea(null);
    setNote('');
    setSeverity('moderate');
    setProblem(null);
    onDraft?.(false);
  };

  return (
    <>
      <GlassCard>
        <AppText variant="heading">What you recorded</AppText>
        {list.length === 0 ? <AppText tone="secondary" style={styles.top}>Nothing. If something hurts or a doctor told you to avoid it, add it below. TRACK then leaves out every exercise that loads it.</AppText> : null}
        {list.map((l, i) => (
          <Row
            key={`${l.body_area}-${i}`}
            label={labelOf(BODY_AREAS.map((a) => [a.id, a.label] as const), l.body_area)}
            detail={[labelOf(SEVERITIES, l.severity), l.description].filter(Boolean).join(' · ')}
            right={<Button label={removeLabel} variant="ghost" onPress={() => remove(i)} />}
            last={i === list.length - 1}
          />
        ))}
      </GlassCard>
      <GlassCard index={1}><View style={styles.gap}>
        <Choice label="Add a limitation" value={area} options={BODY_AREAS.map((a) => [a.id, a.label] as const)} onChange={choose} />
        {area ? (
          <>
            <Choice label="How bad is it?" value={severity} options={SEVERITIES} onChange={setSeverity} />
            <MultiChoice label="Leave out exercises with" value={tags} options={(Object.entries(STRESS_TAGS) as [StressTag, string][])} onChange={setTags} />
            <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={200} />
            {area === 'medical' || severity === 'severe' ? <AppText tone="warning">Please check with a doctor before you train with this. TRACK can leave exercises out, but it cannot judge what is safe for you.</AppText> : null}
            {problem ? <AppText tone="danger">{problem}</AppText> : null}
            <Button label="Add limitation" onPress={save} />
            <Button label="Cancel" variant="ghost" onPress={close} />
          </>
        ) : null}
      </View></GlassCard>
    </>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  wide: { flex: 1.5 },
  top: { marginTop: spacing.sm },
});
