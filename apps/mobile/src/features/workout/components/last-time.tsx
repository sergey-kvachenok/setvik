import { lastTimeMessage } from '@setvik/shared/i18n';
import type { WorkoutExercise } from '@setvik/shared/model';
import { type PastTime, readInCard, setsInPlaces } from '@setvik/shared/workout';
import { memo } from 'react';
import { View } from 'react-native';

import { TapHint } from '@/components/ui';
import { type SetFieldLook, setsText, useSidesSaid } from '@/features/exercise';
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
  readonly testID: string;
};

/**
 * «Прошлый раз, 1 дек», a hint by a tap (requirements 5.2): the sets of the last finished workout with the exercise of the
 * card, or of the last one of its workout of the program (useTimesInProgram), their numbers in the units of the card, «—»
 * for a set that was not done. A number that changes under it does not draw it again.
 */
export const LastTime = memo(function LastTime({ card, last, looks, testID }: Props) {
  useRenderProbe('LastTime');
  const locale = useLocale();
  const format = useFormatMessage();
  const sidesSaid = useSidesSaid();
  const { setList, workout } = useTheme().theme.layout;
  const today = useAppStore((state) => selectRunningWorkout(state)?.localDay);
  if (today === undefined) return null;
  const sets = setsInPlaces(readInCard(card, last.sets));
  const { side, bottom } = workout.lastTime;
  return (
    // Over the sets that come after it, for what it shows covers them.
    <View style={{ paddingHorizontal: side, paddingBottom: bottom, zIndex: 1 }}>
      <TapHint
        testID={testID}
        title={format(lastTimeMessage(last.localDay, today))}
        said={setsText(looks, sets, locale, sidesSaid)}
        // The dots take the space over it; under it the names of the columns take no tap.
        room={{ top: 0, bottom: bottom + setList.headMinHeight }}
      >
        {setsText(looks, sets, locale)}
      </TapHint>
    </View>
  );
});
