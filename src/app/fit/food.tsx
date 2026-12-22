import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { AppText, Button, Choice, Card, IconButton, NumberStepper, ProgressBar, Row, Screen, Stat, TextField, spacing } from '@/ui';
import { useTable } from '@/data/queryClient';
import { addDays, shortDate } from '@/features/fitness/domain/dates';
import { dayTotals, foodProblem, foodsFor } from '@/features/fitness/domain/foods';
import { calorieFloor, suggestCalories } from '@/features/fitness/domain/targets';
import type { CustomFood, Meal, ValueSource } from '@/features/fitness/domain/types';
import { parseNumber } from '@/features/fitness/domain/units';
import { message } from '@/features/fitness/labels';
import { deleteCustomFood, deleteFoodLog, logFood, reviewCalories, saveCustomFood, saveFitness } from '@/features/fitness/repo';
import { useFitness, useFoodLogs, type FitnessData } from '@/features/fitness/useFitness';

const MEALS: [Meal, string][] = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snack']];
const mealNow = (): Meal => {
  const h = new Date().getHours();
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner';
};
const tag = (s: ValueSource) => (s === 'label' ? 'From label' : 'Estimate');
type Food = Omit<CustomFood, 'id'> & { id?: string };

export default function FoodScreen() {
  const data = useFitness();
  const { today, fitness, calories, protein } = data;
  const [day, setDay] = useState(today);
  const [meal, setMeal] = useState<Meal>(mealNow);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Food | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [panel, setPanel] = useState<'none' | 'custom' | 'targets'>('none');
  const [error, setError] = useState<string | null>(null);
  const logs = useFoodLogs();
  const custom = useTable<CustomFood>('custom_foods').data;
  const totals = dayTotals(logs, day);
  const entries = logs.filter((l) => l.eaten_on === day);
  const foods = useMemo((): Food[] => {
    const q = search.trim().toLowerCase();
    const common = foodsFor(fitness?.diet_preferences ?? []).map((f): Food => ({ ...f, value_source: 'estimate' }));
    return [...(custom ?? []), ...common].filter((f) => f.name.toLowerCase().includes(q)).slice(0, q ? 20 : 6);
  }, [search, custom, fitness]);
  const { estimate, current, weights } = data;
  // Only for the estimate. A number you chose yourself is never questioned.
  const suggestion = fitness && estimate && current && !fitness.calorie_target
    ? suggestCalories({ points: weights, foodDays: logs.map((l) => l.eaten_on), today, targets: estimate, kg: current.kg, floor: calorieFloor(fitness.sex), adjustment: fitness.calorie_adjustment ?? 0, reviewedOn: fitness.calorie_reviewed_on ?? null })
    : null;
  const attempt = (p: Promise<void>, then?: () => void) =>
    void p.then(
      () => {
        setError(null);
        then?.();
      },
      (e) => setError(message(e)),
    );
  const forget = (f: Food) =>
    Alert.alert(`Delete ${f.name}?`, 'It leaves your food list. Days you already logged stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => attempt(deleteCustomFood(f.id!)) },
    ]);
  const n = parseNumber(quantity);
  const validQuantity = n !== null && n >= 0.01 && n <= 50;
  const add = () =>
    attempt(logFood({ ...picked!, eaten_on: day, meal, quantity: Math.round(n! * 100) / 100 }), () => {
      setPicked(null);
      setSearch('');
      setQuantity('1');
    });

  return (
    <Screen back eyebrow="NUTRITION" title="Food">
      <Card>
        <View style={styles.gap}>
          <View style={styles.between}>
            <IconButton icon="back" label="Previous day" onPress={() => setDay(addDays(day, -1))} />
            <AppText variant="heading">{day === today ? 'Today' : shortDate(day)}</AppText>
            <IconButton icon="next" label="Next day" onPress={() => setDay(addDays(day, 1))} disabled={day >= today} />
          </View>
          <View style={styles.row}>
            <Stat label="Calories" value={entries.length ? totals.kcal.toLocaleString('en-IN') : null} unit="kcal" note={calories ? `of ${calories.toLocaleString('en-IN')}` : undefined} />
            <Stat label="Protein" value={entries.length ? String(totals.protein) : null} unit="g" note={protein ? `of ${protein} g` : undefined} />
          </View>
          {calories ? <ProgressBar progress={totals.kcal / calories} label="Calories" /> : null}
          {protein ? <ProgressBar progress={totals.protein / protein} label="Protein" /> : null}
          {totals.labelShare !== null ? (
            <AppText variant="caption" tone="muted">
              {totals.labelShare > 0.99 ? 'All values come from packet labels.' : totals.labelShare > 0 ? `${Math.round(totals.labelShare * 100)}% of these calories come from packet labels. The rest are estimates.` : 'All values are estimates.'}
            </AppText>
          ) : null}
          <Button label={panel === 'targets' ? 'Close targets' : 'Change targets'} variant="ghost" onPress={() => setPanel(panel === 'targets' ? 'none' : 'targets')} />
        </View>
      </Card>
      {suggestion && suggestion.delta !== null ? (
        <Card raised>
          <View style={styles.gap}>
            <AppText variant="heading">{suggestion.delta > 0 ? `Eat ${suggestion.delta} kcal more?` : `Try ${-suggestion.delta} kcal less?`}</AppText>
            <AppText tone="secondary">{suggestion.reason}</AppText>
            <View style={styles.row}>
              <Button label="No, keep it" variant="secondary" onPress={() => attempt(reviewCalories(0))} style={styles.flex} />
              <Button label="Yes" onPress={() => attempt(reviewCalories(suggestion.delta))} style={styles.flex} />
            </View>
          </View>
        </Card>
      ) : null}
      {panel === 'targets' && fitness ? <Targets data={data} waiting={suggestion && suggestion.delta === null ? suggestion.waiting : null} done={() => setPanel('none')} /> : null}
      {error ? <AppText tone="danger">{error}</AppText> : null}

      <Card index={1} raised>
        <View style={styles.gap}>
          <AppText variant="heading">Add food</AppText>
          <Choice options={MEALS} value={meal} onChange={setMeal} />
          {picked ? (
            <>
              <View>
                <AppText variant="bodyStrong">{picked.name}</AppText>
                <AppText tone="secondary">{picked.serving}: {picked.kcal} kcal, {picked.protein_g} g protein · {tag(picked.value_source)}</AppText>
              </View>
              <NumberStepper label="Servings" text={quantity} onText={setQuantity} step={0.5} min={0.5} max={50} />
              <View style={styles.row}>
                <Button label="Cancel" variant="secondary" onPress={() => setPicked(null)} style={styles.flex} />
                <Button label="Add" disabled={!validQuantity} onPress={add} style={styles.flex} />
              </View>
            </>
          ) : (
            <>
              <TextField label="Search" value={search} onChangeText={setSearch} placeholder="Dal, idli, chicken…" />
              <View>
                {foods.map((f, i) => (
                  <Row
                    key={f.id ?? f.name}
                    label={f.name}
                    detail={`${f.serving} · ${f.kcal} kcal · ${f.protein_g} g protein · ${tag(f.value_source)}`}
                    last={i === foods.length - 1}
                    onPress={() => setPicked(f)}
                    right={f.id ? <IconButton icon="close" tone="plain" label={`Delete saved food ${f.name}`} onPress={() => forget(f)} /> : undefined}
                  />
                ))}
                {foods.length === 0 ? <AppText tone="secondary">Not in the list. Add it as your own food.</AppText> : null}
              </View>
              <Button label={panel === 'custom' ? 'Close' : 'Add my own food'} variant="secondary" onPress={() => setPanel(panel === 'custom' ? 'none' : 'custom')} />
            </>
          )}
        </View>
      </Card>
      {panel === 'custom' ? (
        <OwnFood
          initialName={search}
          done={(f) => {
            setPanel('none');
            setPicked(f);
          }}
        />
      ) : null}

      {MEALS.map(([m, label]) => {
        const list = entries.filter((e) => e.meal === m);
        if (!list.length) return null;
        return (
          <Card key={m} index={2}>
            <AppText variant="heading">{label}</AppText>
            {list.map((e, i) => (
              <Row
                key={e.id}
                label={e.name}
                detail={`${e.quantity} × ${e.serving} · ${Math.round(e.kcal * e.quantity)} kcal · ${Math.round(e.protein_g * e.quantity)} g protein · ${tag(e.value_source)}`}
                last={i === list.length - 1}
                right={<IconButton icon="close" tone="plain" label={`Remove ${e.name}`} onPress={() => attempt(deleteFoodLog(e.id))} />}
              />
            ))}
          </Card>
        );
      })}
      {entries.length === 0 ? <AppText tone="secondary">Nothing logged {day === today ? 'today' : 'on this day'}.</AppText> : null}
    </Screen>
  );
}

function OwnFood({ initialName, done }: { initialName: string; done: (f: Food) => void }) {
  const [name, setName] = useState(initialName);
  const [serving, setServing] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [source, setSource] = useState<ValueSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const k = parseNumber(kcal);
    const p = parseNumber(protein);
    const problem = foodProblem(name, k, p) ?? (source ? null : 'Say where the numbers come from.');
    if (problem) return setError(problem);
    const food: Food = { name: name.trim(), serving: serving.trim() || '1 serving', kcal: Math.round(k! * 10) / 10, protein_g: Math.round(p! * 10) / 10, value_source: source! };
    try {
      await saveCustomFood(food);
      done(food);
    } catch (e) {
      setError(message(e));
    }
  };
  return (
    <Card>
      <View style={styles.gap}>
        <AppText variant="heading">Your own food</AppText>
        <TextField label="Name" value={name} onChangeText={setName} maxLength={80} />
        <TextField label="One serving is" value={serving} onChangeText={setServing} placeholder="1 bar (40 g)" maxLength={60} />
        <TextField label="Calories per serving" value={kcal} onChangeText={setKcal} keyboardType="decimal-pad" maxLength={6} />
        <TextField label="Protein per serving (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" maxLength={5} />
        <Choice label="Where are these numbers from?" options={[['label', 'Packet label'], ['estimate', 'My estimate']] as const} value={source} onChange={setSource} />
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <Button label="Save food" onPress={() => void save()} />
      </View>
    </Card>
  );
}

function Targets({ data, waiting, done }: { data: FitnessData; waiting: string | null; done: () => void }) {
  const { fitness, estimate } = data;
  const [kcal, setKcal] = useState(String(data.calories ?? ''));
  const [protein, setProtein] = useState(String(data.protein ?? ''));
  const [error, setError] = useState<string | null>(null);
  const floor = calorieFloor(fitness!.sex);
  const save = (patch: { calorie_target: number | null; protein_target_g: number | null }) => void saveFitness(patch).then(done, (e) => setError(message(e)));
  const own = () => {
    const k = parseNumber(kcal);
    const p = parseNumber(protein);
    if (k === null || k < floor || k > 6000) return setError(`Choose between ${floor.toLocaleString('en-IN')} and 6,000 kcal. Going lower needs medical advice.`);
    if (p === null || p < 20 || p > 300) return setError('Choose between 20 and 300 g of protein.');
    save({ calorie_target: Math.round(k), protein_target_g: Math.round(p) });
  };
  return (
    <Card>
      <View style={styles.gap}>
        <AppText variant="heading">Daily targets</AppText>
        {estimate ? (
          <>
            {estimate.cautions.map((c) => <AppText key={c} tone="warning">{c}</AppText>)}
            <View>
              <Row label="Keeps your weight steady" value={`${estimate.maintenance.toLocaleString('en-IN')} kcal`} />
              <Row label="Estimate for your goal" detail={estimate.reason} value={`${estimate.calories.toLocaleString('en-IN')} kcal`} />
              <Row label="Protein" detail={estimate.proteinReason} value={estimate.protein === null ? 'Ask a doctor' : `${estimate.protein} g`} last />
            </View>
            {estimate.goal === 'lose' ? <Choice label="Pace" options={[['gentle', 'Gentle'], ['moderate', 'Moderate']] as const} value={fitness!.deficit_pace ?? 'moderate'} onChange={(deficit_pace) => void saveFitness({ deficit_pace }).catch((e) => setError(message(e)))} /> : null}
            <AppText variant="caption" tone="muted">The deficit is never above 500 kcal a day. The estimate can be off by 10% or more, and workouts are not added on top. {waiting}</AppText>
          </>
        ) : <AppText tone="secondary">No estimate. It needs your height, weight and date of birth, and is made for adults only.</AppText>}
        <TextField label="Calories" value={kcal} onChangeText={setKcal} keyboardType="number-pad" maxLength={4} />
        <TextField label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="number-pad" maxLength={3} />
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <Button label="Use my numbers" onPress={own} />
        {estimate ? <Button label="Use the estimate" variant="secondary" onPress={() => save({ calorie_target: null, protein_target_g: null })} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flex: { flex: 1 },
});
