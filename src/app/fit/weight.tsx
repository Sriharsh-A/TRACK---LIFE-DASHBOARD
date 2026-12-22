import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Choice, Card, IconButton, ProgressBar, Row, Screen, Stat, TextField, TrendChart, spacing } from '@/ui';
import { milestones, targetProgress, tooFast, weeklyAverages, weeklyTrend } from '@/features/fitness/domain/body';
import { addDays, daysBetween, shortDate, weekStart } from '@/features/fitness/domain/dates';
import type { BodyMetric } from '@/features/fitness/domain/types';
import { formatWeight, fromDisplayLength, fromDisplayWeight, lengthUnit, parseNumber, toDisplayLength, toDisplayWeight, weightUnit } from '@/features/fitness/domain/units';
import { message } from '@/features/fitness/labels';
import { deleteBody, logBody, type Measurements } from '@/features/fitness/repo';
import { useFitness } from '@/features/fitness/useFitness';

type Part = 'waist_cm' | 'chest_cm' | 'hips_cm' | 'arm_cm' | 'thigh_cm';
/** Limits match the database. */
const PARTS: [Part, string, number, number][] = [
  ['waist_cm', 'Waist', 20, 300], ['chest_cm', 'Chest', 20, 300], ['hips_cm', 'Hips', 20, 300], ['arm_cm', 'Upper arm', 5, 100], ['thigh_cm', 'Thigh', 10, 150],
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const month = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

export default function WeightScreen() {
  const { weights, body, fitness, unit, today, current } = useFitness();
  const [weight, setWeight] = useState('');
  const [parts, setParts] = useState<Partial<Record<Part, string>>>({});
  const [more, setMore] = useState(false);
  const [daysAgo, setDaysAgo] = useState<0 | 1>(0);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [all, setAll] = useState(false);
  const show = (kg: number) => formatWeight(kg, unit);
  const target = fitness?.target_weight_kg ?? null;
  const start = fitness?.start_weight_kg ?? null;
  const trend = weeklyTrend(weights, today);
  const thisWeek = weeklyAverages(weights).find((w) => w.week === weekStart(today));
  const chart = weights.slice(-90);
  const first = chart[0];
  const rows = [...body].sort((a, b) => b.measured_on.localeCompare(a.measured_on));

  const write = async (values: Measurements) => {
    try {
      await logBody(addDays(today, -daysAgo), values);
      setWeight('');
      setParts({});
      setNote({ text: 'Saved.', bad: false });
    } catch (e) {
      setNote({ text: message(e), bad: true });
    }
  };
  const save = () => {
    const values: Measurements = {};
    if (weight.trim()) {
      const n = parseNumber(weight);
      const kg = n === null ? 0 : fromDisplayWeight(n, unit);
      if (kg < 20 || kg > 400) return setNote({ text: 'Check the weight.', bad: true });
      values.weight_kg = kg;
    }
    for (const [key, label, min, max] of PARTS) {
      const typed = parts[key]?.trim();
      if (!typed) continue;
      const n = parseNumber(typed);
      const cm = n === null ? 0 : fromDisplayLength(n, unit);
      if (cm < min || cm > max) return setNote({ text: `Check the ${label.toLowerCase()} measurement.`, bad: true });
      values[key] = cm;
    }
    if (!Object.keys(values).length) return setNote({ text: 'Enter a value first.', bad: true });
    // A slip like 57 for 75 would bend every average.
    if (values.weight_kg && current && Math.abs(values.weight_kg - current.kg) > current.kg * 0.1) {
      return Alert.alert('Is that right?', `${show(values.weight_kg)} is very different from your last entry, ${show(current.kg)}.`, [
        { text: 'Change it', style: 'cancel' },
        { text: 'It is right', onPress: () => void write(values) },
      ]);
    }
    void write(values);
  };
  const remove = (r: BodyMetric) =>
    Alert.alert('Delete this entry?', shortDate(r.measured_on), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteBody(r.id).catch((e) => setNote({ text: message(e), bad: true })) },
    ]);
  const describe = (r: BodyMetric) => PARTS.filter(([k]) => r[k] != null).map(([k, l]) => `${l} ${toDisplayLength(r[k]!, unit)} ${lengthUnit(unit)}`).join(' · ');

  return (
    <Screen back eyebrow="BODY" title="Weight">
      <Card raised>
        <View style={styles.gap}>
          <Choice options={[[0, 'Today'], [1, 'Yesterday']] as const} value={daysAgo} onChange={setDaysAgo} />
          <TextField label={`Weight (${weightUnit(unit)})`} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" maxLength={6} placeholder={current ? String(toDisplayWeight(current.kg, unit)) : ''} />
          {more
            ? PARTS.map(([key, label]) => (
                <TextField key={key} label={`${label} (${lengthUnit(unit)})`} value={parts[key] ?? ''} onChangeText={(t) => setParts((p) => ({ ...p, [key]: t }))} keyboardType="decimal-pad" maxLength={5} />
              ))
            : null}
          {note ? <AppText tone={note.bad ? 'danger' : 'success'} accessibilityLiveRegion="polite">{note.text}</AppText> : null}
          <Button label="Save" onPress={save} />
          <Button label={more ? 'Hide measurements' : 'Add measurements'} variant="ghost" onPress={() => setMore(!more)} />
        </View>
      </Card>

      <Card index={1}>
        <View style={styles.gap}>
          <View style={styles.row}>
            <Stat label="Average this week" value={thisWeek ? String(toDisplayWeight(thisWeek.kg, unit)) : null} unit={weightUnit(unit)} />
            <Stat label="Change per week" value={trend === null ? null : `${trend > 0 ? '+' : ''}${toDisplayWeight(trend, unit)}`} unit={weightUnit(unit)} note={trend === null ? 'Needs 4 entries over 10 days' : 'Last 4 weeks'} />
          </View>
          {current && tooFast(trend, current.kg) ? (
            <AppText tone="warning">You are losing more than 1% of your weight a week. That is faster than recommended. Eat a little more, and see a doctor if it was not planned.</AppText>
          ) : null}
          {first && chart.length >= 2 ? (
            <TrendChart
              points={chart.map((p) => ({ x: daysBetween(first.date, p.date), y: p.kg, label: shortDate(p.date) }))}
              format={show}
              target={target ? { y: target, label: `Target ${show(target)}` } : null}
              summary={`Weight from ${show(first.kg)} to ${show(chart[chart.length - 1]!.kg)}`}
            />
          ) : (
            <AppText tone="secondary">Your chart starts with the second entry. Weigh yourself at the same time of day for steadier numbers.</AppText>
          )}
        </View>
      </Card>

      <Card index={2}>
        <View style={styles.gap}>
          <AppText variant="heading">Target</AppText>
          {current && target && start ? (
            <>
              <AppText tone="secondary">{show(start)} → {show(target)} · {Math.round(targetProgress(start, current.kg, target) * 100)}%</AppText>
              <ProgressBar progress={targetProgress(start, current.kg, target)} label="Progress to target" />
              <View>
                {milestones(start, current.kg, target, today).map((m, i, list) => (
                  <Row key={m.kg} label={show(m.kg)} value={m.reached ? 'Reached' : `${month(m.by)} to ${month(m.latest)}`} last={i === list.length - 1} />
                ))}
              </View>
              <AppText variant="caption" tone="muted">A rough range, not a deadline. It runs from about {target < start ? '0.5%' : '0.25%'} of your weight a week to half that pace, because weight change slows down over time.</AppText>
            </>
          ) : (
            <AppText tone="secondary">{target ? 'Log your weight to see progress.' : 'No target weight set.'}</AppText>
          )}
          <Button label="Change target" variant="secondary" onPress={() => router.push({ pathname: '/fit/setup', params: { step: 'body' } })} />
        </View>
      </Card>

      <Card index={3}>
        <AppText variant="heading">Entries</AppText>
        {rows.length === 0 ? <AppText tone="secondary">Nothing logged yet.</AppText> : null}
        {(all ? rows : rows.slice(0, 10)).map((r) => (
          <Row
            key={r.id}
            label={r.weight_kg ? show(r.weight_kg) : 'Measurements'}
            detail={[shortDate(r.measured_on), describe(r)].filter(Boolean).join(' · ')}
            right={<IconButton icon="close" tone="plain" label={`Delete entry of ${shortDate(r.measured_on)}`} onPress={() => remove(r)} />}
          />
        ))}
        {!all && rows.length > 10 ? <Button label={`Show all ${rows.length}`} variant="ghost" onPress={() => setAll(true)} /> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.lg }, row: { flexDirection: 'row', gap: spacing.md } });
