import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { type Sides, WORKOUT_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { SectionTitle, Switch, UiText } from '@/components/ui';
import { useSidesChoices } from '@/features/exercise';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly selected: Sides;
  readonly onChoose: (sides: Sides) => void;
};

/** «Стороны» of an exercise in the running workout (requirements 5.5, «5.2б»), under the choice of the numbers. */
export const SidesChoice = ({ selected, onChoose }: Props) => {
  const t = useMessages();
  const choices = useSidesChoices();
  const { numbers } = useTheme().theme.layout.workout.menu;
  const title = t(MESSAGE_KEY.Sides);
  return (
    // The hint of the numbers over it keeps it away.
    <View>
      <SectionTitle>{title}</SectionTitle>
      <View style={{ marginTop: numbers.titleBottom }}>
        <Switch
          testID={WORKOUT_TEST_ID.Sides}
          label={title}
          size="small"
          isWide
          choices={choices}
          selected={selected}
          onChoose={onChoose}
        />
      </View>
      <UiText size="caption" tone="textSecondary" style={{ marginBottom: numbers.hintBottom }}>
        {t(MESSAGE_KEY.WorkoutSidesHint)}
      </UiText>
    </View>
  );
};
