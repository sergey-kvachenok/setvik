import type { WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import { isDone, workingSetsOf } from '@setvik/shared/workout';
import { memo, useState } from 'react';
import { View } from 'react-native';

import { PART_TEST_ID, TapArea } from '@/components/ui';
import { useSetTitle } from '@/features/exercise';
import { useTheme } from '@/lib/theme/use-theme';

import { dotRoom } from '../lib/dot-room';
import { SetDot } from './set-dot';

type Props = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** Opens a set of the card, by its place among all of them. */
  readonly onOpen: (index: number) => void;
  readonly testID: string;
};

/**
 * The dots under the name of an exercise whose sets are shown: a tap on one opens its set, as a tap on its row in the
 * spread list does (requirements 5.2). A warm-up has none. A number that is being typed does not draw them again.
 */
export const OpenSetDots = memo(function OpenSetDots({ card, sets, onOpen, testID }: Props) {
  const titleOf = useSetTitle();
  const { dots } = useTheme().theme.layout.workout;
  // How many stand in a line, and so where the touch zones of the next line begin; until it is known they are one line.
  const [width, setWidth] = useState<number | null>(null);
  const working = workingSetsOf(sets);
  return (
    <View
      testID={testID}
      onLayout={({ nativeEvent }) => {
        setWidth(nativeEvent.layout.width);
      }}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: dots.gap }}
    >
      {working.map((set, at) => {
        const index = sets.indexOf(set);
        return (
          <TapArea
            key={set.id}
            testID={PART_TEST_ID.row(testID, index)}
            accessibilityLabel={titleOf({ isWarmUp: false, number: at + 1 }, isDone(set))}
            onPress={() => {
              onOpen(index);
            }}
            drawnHeight={dots.size}
            room={dotRoom({ at, count: working.length, width }, dots)}
          >
            <SetDot card={card} set={set} />
          </TapArea>
        );
      })}
    </View>
  );
});
