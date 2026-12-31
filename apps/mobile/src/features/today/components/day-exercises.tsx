import { MESSAGE_KEY, startsFromLastMessage } from '@setvik/shared/i18n';
import { TODAY_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';
import { View } from 'react-native';

import { ICON, IconLine, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { selectExerciseIds } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { DayExercise } from './day-exercise';

type Props = {
  readonly programWorkoutId: string;
  /** The day it was last done; undefined: never, or that is not known. */
  readonly lastDay: string | undefined;
  readonly today: string;
  /** Without it, it is there only for its height. */
  readonly isShown: boolean;
};

/** The exercises of a workout of the program, and the day whose numbers it starts with; or that it has none. */
export const DayExercises = memo(function DayExercises({
  programWorkoutId,
  lastDay,
  today,
  isShown,
}: Props) {
  useRenderProbe('DayExercises');
  const t = useMessages();
  const format = useFormatMessage();
  const { tapCard, today: layout } = useTheme().theme.layout;
  const ids = useAppStore((state) => selectExerciseIds(state, programWorkoutId));
  return (
    <View
      {...(isShown && { testID: TODAY_TEST_ID.Exercises })}
      style={{ gap: ids.length === 0 ? 0 : tapCard.gap }}
    >
      {ids.length === 0 ? (
        <UiText size="caption" tone="textSecondary">
          {t(MESSAGE_KEY.TodayWorkoutEmpty)}
        </UiText>
      ) : (
        <>
          <View style={{ gap: layout.list.gap }}>
            {ids.map((id) => (
              <DayExercise key={id} id={id} />
            ))}
          </View>
          {lastDay === undefined ? null : (
            <IconLine icon={ICON.History} testID={isShown ? TODAY_TEST_ID.Last : undefined}>
              {format(startsFromLastMessage(lastDay, today))}
            </IconLine>
          )}
        </>
      )}
    </View>
  );
});
