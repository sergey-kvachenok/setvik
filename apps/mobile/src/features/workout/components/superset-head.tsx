import { MESSAGE_KEY, roundsLeftMessage } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { View } from 'react-native';

import { DragHandle, TapArea, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { selectRoundsLeft } from '../lib/read-workout';

type Props = {
  /** Its first exercise, and the place of that one. */
  readonly firstId: string;
  readonly place: number;
  /** Opens the superset by an exercise of it; null: it is open, and its head is only a heading. */
  readonly onOpen: ((id: string) => void) | null;
};

/** «⠿ СУПЕРСЕТ», and how many rounds are left of it while some are. A tap on that of a closed one opens it. */
export const SupersetHead = ({ firstId, place, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { dragHandle, workout } = useTheme().theme.layout;
  const { head } = workout.superset;
  const left = roundsLeftMessage(useAppStore((state) => selectRoundsLeft(state, firstId)));
  const name = t(MESSAGE_KEY.Superset);
  const rounds = left === null ? null : format(left);
  const said = rounds === null ? name : `${name}, ${rounds}`;
  const words = (
    <View
      style={{
        flexDirection: 'row',
        // A large font puts the rounds under the name.
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        columnGap: head.gap,
      }}
    >
      <UiText size="supersetName" weight="heading" style={{ textTransform: 'uppercase' }}>
        {name}
      </UiText>
      {rounds === null ? null : (
        <UiText size="superset" weight="bold" tone="textSecondary">
          {rounds}
        </UiText>
      )}
    </View>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: head.gap,
        paddingTop: head.top,
        paddingRight: head.right,
        paddingBottom: head.bottom,
        paddingLeft: head.left,
      }}
    >
      <DragHandle
        testID={WORKOUT_TEST_ID.handle(place)}
        label={t(MESSAGE_KEY.Drag)}
        gap={head.gap}
      />
      {onOpen === null ? (
        <View
          testID={WORKOUT_TEST_ID.SupersetHead}
          accessible
          accessibilityRole="header"
          accessibilityLabel={said}
          style={{ flex: 1 }}
        >
          {words}
        </View>
      ) : (
        <TapArea
          testID={WORKOUT_TEST_ID.SupersetHead}
          accessibilityLabel={said}
          onPress={() => {
            onOpen(firstId);
          }}
          // As high as ⠿ beside it, whose own touch zone ends where this begins; under it the first exercise does.
          drawnHeight={dragHandle.height}
          room={{ top: head.top, bottom: head.bottom, left: 0 }}
          style={{ flex: 1 }}
        >
          {words}
        </TapArea>
      )}
    </View>
  );
};
