import { MESSAGE_KEY, roundsLeftMessage } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { View } from 'react-native';

import { DragHandle, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { selectRoundsLeft } from '../lib/read-workout';

type Props = {
  /** Its first exercise, and the place of that one. */
  readonly firstId: string;
  readonly place: number;
};

/** «⠿ СУПЕРСЕТ», and how many rounds are left of it while some are. */
export const SupersetHead = ({ firstId, place }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { head } = useTheme().theme.layout.workout.superset;
  const left = roundsLeftMessage(useAppStore((state) => selectRoundsLeft(state, firstId)));
  const name = t(MESSAGE_KEY.Superset);
  const rounds = left === null ? null : format(left);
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
      <View
        testID={WORKOUT_TEST_ID.SupersetHead}
        accessible
        accessibilityRole="header"
        accessibilityLabel={rounds === null ? name : `${name}, ${rounds}`}
        style={{
          flex: 1,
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
    </View>
  );
};
