import { HISTORY_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { View } from 'react-native';

import { SignBox, UiText } from '@/components/ui';
import { TYPE_ICON } from '@/features/library';
import { useTheme } from '@/lib/theme/use-theme';

import { usePastExercise } from '../hooks/use-past-exercise';
import { cardLook } from '../lib/card-look';

type Props = {
  /** Its place in the workout, for its testID. */
  readonly place: number;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
};

/** An exercise of a past workout (requirements 7.1): what it is, and its sets in one line. */
export const PastExercise = ({ place, card, sets }: Props) => {
  const { theme } = useTheme();
  const { layout } = theme;
  const { closed } = layout.workout;
  const { type, name, line, said } = usePastExercise(card, sets);
  return (
    <View
      testID={HISTORY_TEST_ID.exercise(place)}
      accessible
      accessibilityLabel={said}
      style={[
        cardLook(theme),
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: closed.gap,
          // Inside the edge.
          minHeight: closed.minHeight + 2 * layout.border,
          paddingVertical: closed.vertical,
          paddingHorizontal: closed.side,
        },
      ]}
    >
      <SignBox sign={TYPE_ICON[type]} />
      <View style={{ flex: 1, minWidth: 0, gap: layout.history.row.textGap }}>
        <UiText size="item" weight="bold">
          {name}
        </UiText>
        <UiText size="setLine" weight="semiBold" tone="textSecondary">
          {line}
        </UiText>
      </View>
    </View>
  );
};
