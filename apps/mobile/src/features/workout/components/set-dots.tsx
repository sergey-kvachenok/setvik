import { setsDoneMessage } from '@setvik/shared/i18n';
import type { WorkoutSet } from '@setvik/shared/model';
import { workingSetsOf } from '@setvik/shared/workout';
import { View } from 'react-native';

import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useTheme } from '@/lib/theme/use-theme';

import { progressOf } from '../lib/read-workout';

type Props = {
  readonly sets: readonly WorkoutSet[];
  /** They have the whole width of the name over them, and not only a part of the line beside it. */
  readonly isUnderName?: boolean;
};

/** A dot per working set of an exercise, as many filled from the left as there are done sets (requirements 5.2). */
export const SetDots = ({ sets, isUnderName = false }: Props) => {
  const format = useFormatMessage();
  const { theme } = useTheme();
  const { size, gap, maxWidth } = theme.layout.workout.dots;
  const c = theme.colors;
  const progress = progressOf(sets);
  return (
    <View
      accessible
      accessibilityLabel={format(setsDoneMessage(progress))}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap, ...(!isUnderName && { maxWidth }) }}
    >
      {workingSetsOf(sets).map((set, index) => (
        <View
          key={set.id}
          style={{
            width: size,
            height: size,
            borderWidth: theme.layout.border,
            borderRadius: size / 2,
            borderColor: index < progress.done ? c.text : c.textSecondary,
            backgroundColor: index < progress.done ? c.accentSecondary : undefined,
          }}
        />
      ))}
    </View>
  );
};
