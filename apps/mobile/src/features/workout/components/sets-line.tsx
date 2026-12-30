import { WORKOUT_TEST_ID, type WorkoutSet } from '@setvik/shared/model';
import { View } from 'react-native';

import type { SetFieldLook } from '@/features/exercise';
import { useTheme } from '@/lib/theme/use-theme';

import { FoldArrow } from './fold-arrow';
import { SetsInLine } from './sets-in-line';

type Props = {
  readonly sets: readonly WorkoutSet[];
  readonly looks: readonly SetFieldLook[];
};

/** All sets of an exercise in one line, and the arrow that spreads them out. */
export const SetsLine = ({ sets, looks }: Props) => {
  const { line } = useTheme().theme.layout.workout;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: line.gap,
        minHeight: line.minHeight,
        paddingTop: line.top,
        paddingRight: line.right,
        paddingLeft: line.left,
      }}
    >
      <SetsInLine testID={WORKOUT_TEST_ID.Line} sets={sets} looks={looks} />
      <FoldArrow isOpen={false} tone="text" />
    </View>
  );
};
