import { MESSAGE_KEY, type MessageKey, setsDoneMessage } from '@tally/shared/i18n';
import { type ExerciseType, WORKOUT_TEST_ID, type WorkoutSet } from '@tally/shared/model';
import { isCardDone } from '@tally/shared/workout';

import { StyleSheet, View } from 'react-native';

import { DragHandle, SignBox, TapArea, UiText, useLiftedLook } from '@/components/ui';
import { TYPE_ICON } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useLimeEdge } from '../hooks/use-lime-edge';
import { progressOf } from '../lib/read-workout';
import { SetDots } from './set-dots';

type Props = {
  readonly name: string;
  readonly type: ExerciseType;
  readonly sets: readonly WorkoutSet[];
  readonly isLifted: boolean;
  /** What TalkBack says of its timer; null: none runs. */
  readonly timerKey: MessageKey | null;
  readonly onPress: () => void;
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
};

/**
 * An exercise that is not open, as a row without a frame: ⠿, its sign, its name and how far it is; one that is
 * finished is muted. A dragged one has a frame, over the row, which stays as high as it is.
 */
export const ClosedCard = ({ name, type, sets, isLifted, timerKey, onPress, place }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { colors, layout, radii } = useTheme().theme;
  const { closed } = layout.workout;
  const isFinished = isCardDone(sets);
  const lifted = useLiftedLook();
  const edge = useLimeEdge('timer');
  const said = `${name}, ${format(setsDoneMessage(progressOf(sets)))}`;
  return (
    <View
      // The lifted look may not take the handle to another view of the phone (SortableCell).
      collapsable={false}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: closed.gap,
        paddingLeft: closed.side,
        borderRadius: isLifted ? radii.control : 0,
        ...(isLifted && lifted),
        ...(timerKey !== null && edge),
      }}
    >
      <DragHandle
        testID={WORKOUT_TEST_ID.handle(place)}
        label={t(MESSAGE_KEY.Drag)}
        gap={closed.gap}
      />
      <TapArea
        testID={WORKOUT_TEST_ID.card(place)}
        accessibilityLabel={timerKey === null ? said : `${said}, ${t(timerKey)}`}
        onPress={onPress}
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: closed.gap,
          minHeight: closed.minHeight,
          paddingVertical: closed.vertical,
          paddingRight: closed.side,
        }}
      >
        <SignBox sign={isFinished ? 'done' : TYPE_ICON[type]} />
        <UiText
          size="item"
          weight="bold"
          tone={isFinished ? 'textSecondary' : 'text'}
          style={{ flex: 1, minWidth: 0 }}
        >
          {name}
        </UiText>
        <SetDots sets={sets} />
      </TapArea>
      {isLifted ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderWidth: layout.border,
              borderColor: colors.text,
              borderRadius: radii.control,
            },
          ]}
        />
      ) : null}
    </View>
  );
};
