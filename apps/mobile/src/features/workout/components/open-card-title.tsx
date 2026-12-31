import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';
import type { ReactElement } from 'react';
import { View } from 'react-native';

import { ICON, IconButton, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { OpenSetDots } from './open-set-dots';

type Props = {
  /** ⠿, or the letter it has in its superset. */
  readonly lead: ReactElement;
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  readonly testIdOf: (part: string) => string;
  /** Opens a set, by its place. */
  readonly onOpenSet: (index: number) => void;
  readonly onMenu: () => void;
};

/** The first line of an exercise whose sets are shown: what leads it, its name with how far it is under it, and «⋯». */
export const OpenCardTitle = ({ lead, name, card, sets, testIdOf, onOpenSet, onMenu }: Props) => {
  const t = useMessages();
  const { title } = useTheme().theme.layout.workout.open;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: title.gap,
        minHeight: title.top + title.minHeight + title.bottom,
        paddingTop: title.top,
        paddingBottom: title.bottom,
        paddingLeft: title.left,
      }}
    >
      {lead}
      {/* The dots under the name leave it the room for whole words. */}
      <View style={{ flex: 1, minWidth: 0, gap: title.dotsTop }}>
        <UiText size="openCard" weight="heading" heading>
          {name}
        </UiText>
        <OpenSetDots
          testID={testIdOf(WORKOUT_TEST_ID.Dots)}
          card={card}
          sets={sets}
          onOpen={onOpenSet}
        />
      </View>
      <IconButton
        testID={testIdOf(EXERCISE_LIST_TEST_ID.Menu)}
        icon={ICON.More}
        label={t(MESSAGE_KEY.MenuOpen)}
        onPress={onMenu}
      />
    </View>
  );
};
