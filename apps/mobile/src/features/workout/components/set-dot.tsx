import { areSidesApart } from '@setvik/shared/exercise';
import type { WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import { cardOfSet, isDone } from '@setvik/shared/workout';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly card: WorkoutExercise;
  readonly set: WorkoutSet;
};

/** A working set of an exercise as a dot: filled once it is done, a diamond while its sides are apart (requirements 5.2). */
export const SetDot = ({ card, set }: Props) => {
  const { theme } = useTheme();
  const { size, diamond } = theme.layout.workout.dots;
  const c = theme.colors;
  const isFilled = isDone(set);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderWidth: theme.layout.border,
        borderColor: isFilled ? c.text : c.textSecondary,
        backgroundColor: isFilled ? c.accentSecondary : undefined,
        ...(areSidesApart(cardOfSet(card, set))
          ? { transform: [{ rotate: '45deg' }, { scale: diamond }] }
          : { borderRadius: size / 2 }),
      }}
    />
  );
};
