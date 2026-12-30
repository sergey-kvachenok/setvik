import { MESSAGE_KEY, type MessageRef } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { DragHandle, TapArea, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** The place of its first exercise. */
  readonly place: number;
  /** How many rounds there are, or are left; null: nothing is said of them. */
  readonly rounds: MessageRef | null;
  /** Opens the superset; null: its head is only a heading. */
  readonly onOpen: (() => void) | null;
};

/** «⠿ СУПЕРСЕТ» and its rounds (requirements 5.6). A tap on that of a closed one opens it. */
export const SupersetHead = ({ place, rounds: message, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { dragHandle, workout } = useTheme().theme.layout;
  const { head } = workout.superset;
  const name = t(MESSAGE_KEY.Superset);
  const rounds = message === null ? null : format(message);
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
        testID={EXERCISE_LIST_TEST_ID.handle(place)}
        label={t(MESSAGE_KEY.Drag)}
        gap={head.gap}
      />
      {onOpen === null ? (
        <View
          testID={EXERCISE_LIST_TEST_ID.SupersetHead}
          accessible
          accessibilityRole="header"
          accessibilityLabel={said}
          style={{ flex: 1 }}
        >
          {words}
        </View>
      ) : (
        <TapArea
          testID={EXERCISE_LIST_TEST_ID.SupersetHead}
          accessibilityLabel={said}
          onPress={onOpen}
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
