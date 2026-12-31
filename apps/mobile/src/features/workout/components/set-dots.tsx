import { setsDoneMessage } from '@setvik/shared/i18n';
import type { WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import { workingSetsOf } from '@setvik/shared/workout';
import { View } from 'react-native';

import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useTheme } from '@/lib/theme/use-theme';

import { progressOf } from '../lib/read-workout';
import { SetDot } from './set-dot';

type Props = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
};

/** How far an exercise is that is one row: a dot per working set, each in the place of its set. They take no tap. */
export const SetDots = ({ card, sets }: Props) => {
  const format = useFormatMessage();
  const { gap, maxWidth } = useTheme().theme.layout.workout.dots;
  return (
    <View
      accessible
      accessibilityLabel={format(setsDoneMessage(progressOf(sets)))}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap, maxWidth }}
    >
      {workingSetsOf(sets).map((set) => (
        <SetDot key={set.id} card={card} set={set} />
      ))}
    </View>
  );
};
