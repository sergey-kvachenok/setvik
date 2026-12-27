import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutSet } from '@tally/shared/model';
import type { ReactElement } from 'react';
import { View } from 'react-native';

import { ICON, IconButton, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { SetDots } from './set-dots';

type Props = {
  /** ⠿, or the letter it has in its superset. */
  readonly lead: ReactElement;
  readonly name: string;
  readonly sets: readonly WorkoutSet[];
  /** The dots under the name leave it the room for whole words: in a superset (requirements 5.6). */
  readonly areDotsUnder: boolean;
  readonly testIdOf: (part: string) => string;
  readonly onMenu: () => void;
};

/** The first line of an exercise whose sets are shown: what leads it, its name, how far it is, and «⋯». */
export const OpenCardTitle = ({ lead, name, sets, areDotsUnder, testIdOf, onMenu }: Props) => {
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
      <View
        style={{
          flex: 1,
          flexDirection: areDotsUnder ? 'column' : 'row',
          alignItems: areDotsUnder ? 'stretch' : 'center',
          gap: areDotsUnder ? title.dotsTop : title.gap,
          minWidth: 0,
        }}
      >
        <UiText
          size="openCard"
          weight="heading"
          heading
          style={areDotsUnder ? null : { flex: 1, minWidth: 0 }}
        >
          {name}
        </UiText>
        <SetDots sets={sets} />
      </View>
      <IconButton
        testID={testIdOf(WORKOUT_TEST_ID.Menu)}
        icon={ICON.More}
        label={t(MESSAGE_KEY.MenuOpen)}
        onPress={onMenu}
      />
    </View>
  );
};
