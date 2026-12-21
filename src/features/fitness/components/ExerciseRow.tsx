import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Row, spacing } from '@/ui';
import type { Exercise } from '../domain/exercises';

export function Instructions({ exercise }: { exercise: Exercise }) {
  return (
    <View style={styles.steps}>
      {exercise.steps.map((s, i) => <AppText key={s} tone="secondary">{i + 1}. {s}</AppText>)}
    </View>
  );
}

/** Exercise line that opens to show how it is done. */
export function ExerciseRow({ exercise, detail, note, last }: { exercise: Exercise; detail: string; note?: string | null; last?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Row label={exercise.name} detail={detail} last={last || open} onPress={() => setOpen(!open)} right={<AppText variant="label" tone="electric">{open ? 'Hide' : 'How to'}</AppText>} />
      {open ? <Instructions exercise={exercise} /> : null}
      {open && note ? <AppText variant="caption" tone="electric" style={styles.note}>{note}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({ steps: { gap: spacing.xs, paddingBottom: spacing.md }, note: { paddingBottom: spacing.md } });
