import { mainMeasureNameOf } from '@setvik/shared/exercise';
import {
  bestTimeMessage,
  MESSAGE_KEY,
  numbersFromMessage,
  numbersOfDayMessage,
} from '@setvik/shared/i18n';
import {
  type GivenValues,
  type NumbersFrom,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
} from '@setvik/shared/model';
import { readInCard, unitsOfCard } from '@setvik/shared/workout';
import { View } from 'react-native';

import { ChoiceRow, SectionTitle, UiText } from '@/components/ui';
import { setsText, type SidesText, useSetLooks, useSidesSaid } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useNumberChoices } from '../hooks/use-number-choices';
import { useNumbersLock } from '../hooks/use-numbers-lock';

type Props = {
  readonly card: WorkoutExercise;
  readonly onTake: (from: NumbersFrom | null, sets: readonly GivenValues[]) => void;
};

/**
 * «Невыполненные подходы» (requirements 3.2, 5.5): which time in the history, or the program, the sets that are not
 * done take their numbers from. Each says the sets it gives, in the units of the card; the chosen one is marked, also
 * while the choice waits for a timer.
 */
export const NumberChoice = ({ card, onTake }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const locale = useLocale();
  const sidesSaid = useSidesSaid();
  const { numbers } = useTheme().theme.layout.workout.menu;
  const looks = useSetLooks(card, unitsOfCard(card));
  const today = useAppStore((state) => selectRunningWorkout(state)?.localDay);
  const lock = useNumbersLock(card.id);
  const choices = useNumberChoices(card);
  if (today === undefined) return null;
  const lockReason = lock === null ? null : format(lock);
  return (
    <View style={{ marginTop: numbers.top }}>
      <SectionTitle>{t(MESSAGE_KEY.WorkoutNumbers)}</SectionTitle>
      <View style={{ marginTop: numbers.titleBottom, gap: numbers.gap }}>
        {choices.map((choice) => {
          const { from, isChosen, sets } = choice;
          const day = choice.sets === null ? null : choice.day;
          const holds = (sides?: SidesText): string =>
            choice.sets === null
              ? t(choice.missing)
              : setsText(looks, readInCard(card, choice.sets), locale, sides);
          return (
            <ChoiceRow
              key={from}
              testID={WORKOUT_TEST_ID.numbers(from)}
              name={format(
                from === null || day === null
                  ? numbersFromMessage(from)
                  : numbersOfDayMessage(from, day, today),
              )}
              detail={holds()}
              detailSaid={holds(sidesSaid)}
              isChosen={isChosen}
              inactive={sets === null || lockReason !== null ? { reason: lockReason } : undefined}
              onPress={() => {
                if (sets !== null) onTake(from, sets);
              }}
            />
          );
        })}
      </View>
      {lockReason === null ? null : (
        <UiText
          testID={WORKOUT_TEST_ID.MenuLocked}
          size="caption"
          tone="textSecondary"
          style={{ marginBottom: numbers.hintBottom }}
        >
          {lockReason}
        </UiText>
      )}
      <UiText size="caption" tone="textSecondary" style={{ marginBottom: numbers.hintBottom }}>
        {format(bestTimeMessage(mainMeasureNameOf(card.type)))}
      </UiText>
    </View>
  );
};
