import { Row } from '@/ui';
import type { Exercise } from '../domain/exercises';
import { HowToPill } from './HowTo';

/** Exercise line. The whole line, "How to" included, opens the instructions. */
export function ExerciseRow({ exercise, detail, last, onHowTo }: { exercise: Exercise; detail: string; last?: boolean; onHowTo: () => void }) {
  return <Row label={exercise.name} detail={detail} last={last} hint="Shows how to do it" onPress={onHowTo} trailing={<HowToPill />} />;
}
