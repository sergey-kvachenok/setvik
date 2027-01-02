import { HISTORY_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { hasRoomForDoneSet, isDone } from '@setvik/shared/workout';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import { feedCardLook, SignBox, TapArea, UiText } from '@/components/ui';
import { TYPE_ICON } from '@/features/library';
import { useTheme } from '@/lib/theme/use-theme';

import { usePastExercise } from '../hooks/use-past-exercise';
import type { PastGestures } from '../hooks/use-past-gestures';
import { OpenPastExercise } from './open-past-exercise';

type Props = {
  /** Its place in the workout, for its testID. */
  readonly place: number;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  readonly gestures: PastGestures;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/** An exercise of a past workout (requirements 7.1): what it is, and its sets in one line; a tap opens them to be corrected. */
export const PastExercise = ({ place, card, sets, gestures, frame }: Props) => {
  const { theme } = useTheme();
  const { layout } = theme;
  const { closed } = layout.workout;
  const { type, name, line, said } = usePastExercise(card, sets);
  const { open, openSet } = gestures;
  // The others are only counted.
  const done = sets.filter(isDone);
  const sign = <SignBox sign={TYPE_ICON[type]} />;
  if (open?.cardId === card.id)
    return (
      <OpenPastExercise
        testID={HISTORY_TEST_ID.exercise(place)}
        sign={sign}
        name={name}
        card={card}
        sets={done}
        setId={open.setId}
        hasRoom={hasRoomForDoneSet(sets)}
        gestures={gestures}
        frame={frame}
      />
    );
  return (
    <TapArea
      testID={HISTORY_TEST_ID.exercise(place)}
      accessibilityLabel={said}
      accessibilityState={{ expanded: false }}
      onPress={() => {
        openSet(card.id, done[0]?.id ?? null);
      }}
      pressedStyle={{ backgroundColor: theme.colors.surface }}
      style={[
        feedCardLook(theme),
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: closed.gap,
          // Inside the edge.
          minHeight: closed.minHeight + 2 * layout.border,
          paddingVertical: closed.vertical,
          paddingHorizontal: closed.side,
        },
      ]}
    >
      {sign}
      <View style={{ flex: 1, minWidth: 0, gap: layout.history.row.textGap }}>
        <UiText size="item" weight="bold">
          {name}
        </UiText>
        <UiText size="setLine" weight="semiBold" tone="textSecondary">
          {line}
        </UiText>
      </View>
    </TapArea>
  );
};
