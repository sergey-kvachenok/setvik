import { lastTimeMessage } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise } from '@setvik/shared/model';
import { type PastTime, readInCard, setsInPlaces } from '@setvik/shared/workout';
import { memo } from 'react';
import { View } from 'react-native';

import { ICON, IconLine } from '@/components/ui';
import { type SetFieldLook, setsText, type SidesText, useSidesSaid } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly card: WorkoutExercise;
  readonly last: PastTime;
  readonly looks: readonly SetFieldLook[];
};

/**
 * «Прошлый раз, 1 дек: 100×5 · 90×8» (requirements 5.2): the last finished workout with the exercise of the
 * card, or the last one of its workout of the program (useTimesInProgram), its numbers in the units of the card, «—»
 * for a set that was not done. A number that changes under it does not draw it again.
 */
export const LastTime = memo(function LastTime({ card, last, looks }: Props) {
  useRenderProbe('LastTime');
  const locale = useLocale();
  const format = useFormatMessage();
  const sidesSaid = useSidesSaid();
  const { theme } = useTheme();
  const today = useAppStore((state) => selectRunningWorkout(state)?.localDay);
  if (today === undefined) return null;
  const sets = setsInPlaces(readInCard(card, last.sets));
  const inLine = (sides?: SidesText) =>
    format(lastTimeMessage(last.localDay, today, setsText(looks, sets, locale, sides)));
  const { side, bottom } = theme.layout.workout.lastTime;
  return (
    <View style={{ paddingHorizontal: side, paddingBottom: bottom }}>
      <IconLine testID={WORKOUT_TEST_ID.LastTime} icon={ICON.History} said={inLine(sidesSaid)}>
        {inLine()}
      </IconLine>
    </View>
  );
});
