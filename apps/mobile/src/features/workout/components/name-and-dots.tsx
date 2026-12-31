import type { WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import { isCardDone } from '@setvik/shared/workout';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { LabelBox, nameLeast, UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

import { SetDots } from './set-dots';

type Props = {
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** What stands under the name, if anything. */
  readonly children?: ReactNode;
};

/**
 * The name of an exercise that is one row, grey once it is finished, and how far it is. The dots go under the
 * name when they leave its longest word too little room, or the font is large.
 */
export const NameAndDots = ({ name, card, sets, children }: Props) => {
  const { row } = useTheme().theme.layout.workout;
  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: row.gap,
        rowGap: row.dotsTop,
      }}
    >
      <LabelBox least={nameLeast(name, row.name)}>
        <UiText size="item" weight="bold" tone={isCardDone(sets) ? 'textSecondary' : 'text'}>
          {name}
        </UiText>
        {children}
      </LabelBox>
      <SetDots card={card} sets={sets} />
    </View>
  );
};
