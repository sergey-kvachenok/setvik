import { WORKOUT_TEST_ID } from '@setvik/shared/model';
import { runningSecondsOf } from '@setvik/shared/workout';

import { SteadyText, UiText } from '@/components/ui';
import { formatRunningTime } from '@/lib/number-entry/minutes-seconds';
import { useRenderProbe } from '@/lib/perf/render-probe';

import { useNow } from '../hooks/use-now';
import type { ShownWorkout } from '../hooks/use-running-workout';

/** The widest time: 0 is the widest digit of every theme, and a forgotten workout runs past ten hours. */
const WIDEST = '00:00:00';

type Props = Pick<ShownWorkout, 'startedAt' | 'pausedSec'> & {
  /** Beside the title of a header, or on a line of its own. */
  readonly place: 'header' | 'line';
};

/** How long the workout runs. A tick renders only this, and in a header it moves nothing. */
export const WorkoutClock = ({ startedAt, pausedSec, place }: Props) => {
  useRenderProbe('WorkoutClock');
  const time = formatRunningTime(runningSecondsOf({ startedAt, pausedSec }, useNow(startedAt)));
  const look = { testID: WORKOUT_TEST_ID.Clock, weight: 'heading', tone: 'textSecondary' } as const;
  return place === 'line' ? (
    <UiText {...look}>{time}</UiText>
  ) : (
    <SteadyText {...look} widest={WIDEST}>
      {time}
    </SteadyText>
  );
};
