import { mainMeasureNameOf, stepInUse } from '@tally/shared/exercise';
import {
  bestTimeMessage,
  MESSAGE_KEY,
  numbersFromMessage,
  numbersOfDayMessage,
} from '@tally/shared/i18n';
import {
  exerciseKeyOf,
  NUMBERS_FROM,
  type NumbersFrom,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
} from '@tally/shared/model';
import { type PastTime, readInCard } from '@tally/shared/workout';
import { View } from 'react-native';

import { ChoiceRow, SectionTitle, UiText } from '@/components/ui';
import { useSetLooks } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { readShownTimes } from '@/lib/store/history-reader';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useNumbersLock } from '../hooks/use-numbers-lock';
import { SET_SEPARATOR, setText } from '../lib/set-text';

/** The times that may be chosen, in the order of the sheet. */
const OFFERED: readonly NumbersFrom[] = [NUMBERS_FROM.Last, NUMBERS_FROM.Best];

type Props = {
  readonly card: WorkoutExercise;
  readonly onTake: (from: NumbersFrom, time: PastTime) => void;
};

/**
 * «Невыполненные подходы» (requirements 3.2, 5.5): which time in the history the sets that are not done take
 * their numbers from. Each says the sets it gives, in the units of the card; the chosen one is marked, also
 * while the choice waits for a timer.
 */
export const NumberChoice = ({ card, onTake }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const locale = useLocale();
  const { numbers } = useTheme().theme.layout.workout.menu;
  const { weightUnit, distanceUnit } = card;
  const looks = useSetLooks(card, { weightUnit, weightStep: stepInUse(card), distanceUnit });
  const today = useAppStore((state) => selectRunningWorkout(state)?.localDay);
  const lock = useNumbersLock(card.id);
  // The card has asked the same before, so the sheet reads no history.
  const times = readShownTimes(exerciseKeyOf(card) ?? '', card);
  if (today === undefined) return null;
  const lockReason = lock === null ? null : format(lock);
  const missing = t(
    times === null ? MESSAGE_KEY.ErrorSomethingWrong : MESSAGE_KEY.ExerciseHistoryNone,
  );
  return (
    <View style={{ marginTop: numbers.top }}>
      <SectionTitle>{t(MESSAGE_KEY.WorkoutNumbers)}</SectionTitle>
      <View style={{ marginTop: numbers.titleBottom, gap: numbers.gap }}>
        {OFFERED.map((from) => {
          const time = times?.[from] ?? null;
          return (
            <ChoiceRow
              key={from}
              testID={WORKOUT_TEST_ID.numbers(from)}
              name={format(
                time === null
                  ? numbersFromMessage(from)
                  : numbersOfDayMessage(from, time.localDay, today),
              )}
              detail={
                time === null
                  ? missing
                  : readInCard(card, time.sets)
                      .map((set) => setText(looks, set, locale))
                      .join(SET_SEPARATOR)
              }
              isChosen={card.numbersFrom === from}
              inactive={time === null || lockReason !== null ? { reason: lockReason } : undefined}
              onPress={() => {
                if (time !== null) onTake(from, time);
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
