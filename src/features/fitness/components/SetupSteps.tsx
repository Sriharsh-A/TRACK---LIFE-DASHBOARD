import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Choice, Card, MultiChoice, Row, TextField, spacing } from '@/ui';
import { BODY_AREAS, limitationProblem, STRESS_TAGS, type StressTag } from '../domain/limitations';
import { needsClearance, switchUnit, type SetupForm, type SetupStep } from '../domain/setup';
import type { Ability, HealthFlag, Limitation, Severity } from '../domain/types';
import { dateKey } from '../domain/dates';
import { ACTIVITY, DAYS, DIETS, EQUIPMENT, GOALS, HEALTH, LEVELS, MODES, SEVERITIES, SPLITS, labelOf } from '../labels';

export const STEP_TITLE: Record<SetupStep, string> = {
  about: 'About you', body: 'Your body', health: 'Health check', goals: 'Your goals', ability: 'Your starting point', training: 'Your training', equipment: 'Your equipment', lifestyle: 'Steps and food', limitations: 'Injuries and limits',
};

const YES_NO = [['yes', 'Yes'], ['no', 'Not yet']] as const;
const HEALTH_CHOICES: [HealthFlag | 'none', string][] = [...HEALTH, ['none', 'None of these']];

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
        <Card><View style={styles.gap}>
          <AppText variant="label" tone="secondary">Date of birth</AppText>
          <View style={styles.row}>
            <View style={styles.flex}><TextField label="Day" value={form.day} onChangeText={(day) => change({ day })} keyboardType="number-pad" maxLength={2} /></View>
            <View style={styles.flex}><TextField label="Month" value={form.month} onChangeText={(month) => change({ month })} keyboardType="number-pad" maxLength={2} /></View>
            <View style={styles.wide}><TextField label="Year" value={form.year} onChangeText={(year) => change({ year })} keyboardType="number-pad" maxLength={4} /></View>
          </View>
          <TextField label="Country" value={form.country} onChangeText={(country) => change({ country })} autoCapitalize="words" maxLength={60} />
          <Choice label="Sex (optional, sharpens the calorie estimate)" value={form.sex ?? 'none'} options={[['male', 'Male'], ['female', 'Female'], ['none', 'Prefer not to say']] as const} onChange={(v) => change({ sex: v === 'none' ? null : v })} />
          {units}
        </View></Card>
      );
    case 'body':
      return (
        <Card><View style={styles.gap}>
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
        </View></Card>
      );
    case 'health':
      return (
        <Card><View style={styles.gap}>
          <MultiChoice
            label="Does any of this apply to you?"
            value={form.health === null ? [] : form.health.length ? form.health : ['none']}
            options={HEALTH_CHOICES}
            onChange={(picked) => {
              const none = picked[picked.length - 1] === 'none';
              const flags = picked.filter((f): f is HealthFlag => f !== 'none');
              // A new answer needs a new confirmation.
              change({ health: none ? [] : flags.length ? flags : null, cleared: null });
            }}
          />
          {form.health && needsClearance(form.health) ? (
            <>
              <Choice label="Has a doctor said you can do strength training and cardio?" value={form.cleared ? 'yes' : 'no'} options={[['yes', 'Yes'], ['no', 'Not yet']] as const} onChange={(v) => change({ cleared: v === 'yes' ? (form.cleared ?? dateKey()) : null })} />
              {form.cleared ? null : (
                <AppText tone="warning">{form.health.includes('symptoms') ? 'Please see a doctor before you train. TRACK plans no workouts until you confirm here that you were cleared.' : 'Until you confirm this, TRACK plans only easy movement and stretching.'}</AppText>
              )}
            </>
          ) : null}
          <AppText variant="caption" tone="muted">Your body weight alone never limits your plan. This check is a guide, not a medical examination.</AppText>
        </View></Card>
      );
    case 'ability': {
      const set = (patch: Ability) => change({ ability: { ...form.ability, ...patch } });
      const a = form.ability;
      return (
        <Card><View style={styles.gap}>
          <AppText tone="secondary">This picks the version of each exercise you start with. Leave out what you have not tried: TRACK then starts easy.</AppText>
          <Choice label="When did you last train regularly?" value={a.last_trained ?? null} options={[['now', 'I train now'], ['weeks', 'Weeks ago'], ['months', 'Months ago'], ['longer', 'Over a year ago'], ['never', 'Never']] as const} onChange={(last_trained) => set({ last_trained })} />
          <Choice label="Stand up from a chair five times without using your hands" value={a.chair ?? null} options={YES_NO} onChange={(chair) => set({ chair })} />
          <Choice label="Hardest push-up you can do eight times" value={a.push_up ?? null} options={[['floor', 'On the floor'], ['counter', 'Hands on a table'], ['wall', 'Against a wall'], ['none', 'None yet']] as const} onChange={(push_up) => set({ push_up })} />
          <Choice label="Step onto a low step without holding on" value={a.step ?? null} options={YES_NO} onChange={(step) => set({ step })} />
          <Choice label="Get down to the floor and up again" value={a.floor ?? null} options={YES_NO} onChange={(floor) => set({ floor })} />
          <Choice label="Bend forward from the hips with a straight back" value={a.hinge ?? null} options={YES_NO} onChange={(hinge) => set({ hinge })} />
          <Choice label="Walk for ten minutes without stopping" value={a.walk ?? null} options={YES_NO} onChange={(walk) => set({ walk })} />
          <AppText variant="caption" tone="muted">Do not test anything that hurts. These answers are not medical clearance.</AppText>
        </View></Card>
      );
    }
    case 'goals':
      return (
        <Card><View style={styles.gap}>
          <MultiChoice label="What do you want?" value={form.goals} options={GOALS} onChange={(goals) => change({ goals })} />
          <Choice label="Training experience" value={form.level} options={LEVELS} onChange={(level) => change({ level })} />
          <AppText variant="caption" tone="muted">Beginner: under 6 months of regular training. Advanced: several years. This is only the start: your logged workouts decide what comes next.</AppText>
        </View></Card>
      );
    case 'training':
      return (
        <Card><View style={styles.gap}>
          <Choice label="Where do you train?" value={form.location} options={[['home', 'At home'], ['gym', 'At a gym'], ['both', 'Both']] as const} onChange={(location) => change({ location, mode: form.mode ?? (location === 'gym' ? 'gym' : 'home') })} />
          <Choice label="Plan these workouts" value={form.mode} options={MODES} onChange={(mode) => change({ mode })} />
          <MultiChoice label="Workout days" value={form.days} options={DAYS} onChange={(days) => change({ days })} />
          <TextField label="Minutes per workout" value={form.minutes} onChangeText={(minutes) => change({ minutes })} keyboardType="number-pad" maxLength={3} />
          <Choice label="How to split the week" value={form.split} options={SPLITS} onChange={(split) => change({ split })} />
          <AppText variant="caption" tone="muted">TRACK decides how many of these days are hard ones. The others become walking and mobility.</AppText>
        </View></Card>
      );
    case 'equipment':
      return (
        <Card><View style={styles.gap}>
          <MultiChoice label="What do you have at home?" value={form.equipment} options={EQUIPMENT} onChange={(equipment) => change({ equipment })} />
          {form.equipment.includes('dumbbells') ? (
            <TextField label={`Fixed dumbbells, weight of each (${w})`} placeholder={imperial ? '10, 15, 25' : '5, 7.5, 10'} value={form.dumbbells} onChangeText={(dumbbells) => change({ dumbbells })} keyboardType="numbers-and-punctuation" />
          ) : null}
          {form.equipment.includes('dumbbells') ? (
            <>
              <Choice label="How many of the same weight can you hold at once?" value={form.dumbbellCount} options={[[1, 'One'], [2, 'Two']] as const} onChange={(dumbbellCount) => change({ dumbbellCount })} />
              {form.dumbbellCount === 2 ? (
                <Choice label="With two dumbbells, which weight do you write down?" value={form.basis} options={[['each', 'Of each one'], ['total', 'Both together']] as const} onChange={(basis) => change({ basis })} />
              ) : null}
              <TextField label={`Empty adjustable handle (${w}), if you have one`} value={form.handle} onChangeText={(handle) => change({ handle })} keyboardType="decimal-pad" maxLength={5} />
            </>
          ) : null}
          {form.equipment.includes('barbell') ? (
            <TextField label={`Empty barbell (${w}), if you know it`} value={form.barbell} onChangeText={(barbell) => change({ barbell })} keyboardType="decimal-pad" maxLength={5} />
          ) : null}
          {form.equipment.includes('dumbbells') || form.equipment.includes('barbell') ? (
            <>
              <TextField label={`Loose plates (${w} x how many)`} placeholder={imperial ? '10 x 4, 5 x 4' : '2.5 x 4, 1.25 x 4'} value={form.plates} onChangeText={(plates) => change({ plates })} autoCapitalize="none" />
              <AppText variant="caption" tone="muted">TRACK works out which weights you can really make, so it never asks for one you do not have.</AppText>
            </>
          ) : null}
          {form.equipment.includes('barbell') && !form.equipment.includes('rack') ? <AppText variant="caption" tone="muted">Without a rack with safety bars, barbell squats and bench presses are left out.</AppText> : null}
          <Choice label="Space to move" value={form.space} options={[['compact', 'A mat'], ['standard', 'A small room'], ['large', 'Plenty']] as const} onChange={(space) => change({ space })} />
          <AppText variant="caption" tone="muted">Gym workouts assume a full gym. Nothing selected means bodyweight exercises.</AppText>
        </View></Card>
      );
    case 'lifestyle':
      return (
        <Card><View style={styles.gap}>
          <TextField label="Daily step goal" value={form.steps} onChangeText={(steps) => change({ steps })} keyboardType="number-pad" maxLength={5} />
          <Choice label="What do you eat?" value={form.diet[0] ?? null} options={DIETS} onChange={(d) => change({ diet: [d] })} />
        </View></Card>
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
    setTags([]);
    setProblem(null);
  };
  const always: StressTag[] = BODY_AREAS.find((a) => a.id === area)?.avoid ?? [];
  const save = () => {
    const all = [...new Set([...always, ...tags])];
    const issue = limitationProblem(area ?? '', all);
    if (issue) return setProblem(issue);
    add({ body_area: area!, severity, avoid_tags: all, description: note.trim() || null });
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
      <Card>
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
      </Card>
      <Card index={1}><View style={styles.gap}>
        <Choice label="Add a limitation" value={area} options={BODY_AREAS.map((a) => [a.id, a.label] as const)} onChange={choose} />
        {area ? (
          <>
            <Choice label="How bad is it?" value={severity} options={SEVERITIES} onChange={setSeverity} />
            {always.length ? (
              <View>
                <AppText variant="label" tone="secondary">Always left out for this area</AppText>
                <AppText>{always.map((t) => STRESS_TAGS[t]).join(', ')}</AppText>
                <AppText variant="caption" tone="muted">These come back when it is healed, or when you confirm in your profile that a professional allowed them.</AppText>
              </View>
            ) : null}
            <MultiChoice label={always.length ? 'Also leave out' : 'Leave out exercises with'} value={tags} options={(Object.entries(STRESS_TAGS) as [StressTag, string][]).filter(([t]) => !always.includes(t))} onChange={setTags} />
            <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={200} />
            {area === 'medical' || severity === 'severe' ? <AppText tone="warning">Please check with a doctor before you train with this. TRACK can leave exercises out, but it cannot judge what is safe for you.</AppText> : null}
            {problem ? <AppText tone="danger">{problem}</AppText> : null}
            <Button label="Add limitation" onPress={save} />
            <Button label="Cancel" variant="ghost" onPress={close} />
          </>
        ) : null}
      </View></Card>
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
