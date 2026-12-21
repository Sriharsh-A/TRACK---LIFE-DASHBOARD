import { Screen } from '@/ui';
import { NotBuiltYet } from '@/features/shared/NotBuiltYet';

export default function CareerScreen() {
  return (
    <Screen eyebrow="YOUR PATH" title="Career">
      <NotBuiltYet
        phase={3}
        items={[
          'Milestone countdowns',
          "Today's study: topic, objectives, exercise, assignment",
          'Skill roadmap, step by step',
          'Applications, interviews and resume versions',
        ]}
      />
    </Screen>
  );
}
