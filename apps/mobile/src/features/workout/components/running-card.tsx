import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';
import { useContext } from 'react';

import { OneAtATimeContext, TapCard, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useWorkoutName } from '@/lib/i18n/use-workout-name';
import { useRenderProbe } from '@/lib/perf/render-probe';

import { useContinueWorkout } from '../hooks/use-continue-workout';
import type { ShownWorkout } from '../hooks/use-running-workout';
import { WorkoutClock } from './workout-clock';

type Props = { readonly workout: ShownWorkout };

/** «Идёт тренировка» on «Сегодня» (requirements 5.1): its time, and the way back to it. */
export const RunningCard = ({ workout }: Props) => {
  const { id, startedAt, pausedSec } = workout;
  useRenderProbe('RunningCard');
  const t = useMessages();
  const running = t(MESSAGE_KEY.WorkoutRunning);
  const name = useWorkoutName()(workout.programWorkoutName);
  const label = t(MESSAGE_KEY.Continue);
  const oneAtATime = useContext(OneAtATimeContext);
  const goOn = useContinueWorkout(id);
  return (
    <TapCard
      testID={WORKOUT_TEST_ID.Running}
      label={label}
      accessibilityLabel={`${running}. ${name}. ${label}`}
      onPress={() => {
        oneAtATime(goOn);
      }}
    >
      <UiText size="caption" weight="bold" tone="textSecondary">
        {running}
      </UiText>
      <UiText size="running" weight="heading">
        {name}
      </UiText>
      <WorkoutClock startedAt={startedAt} pausedSec={pausedSec} place="line" />
    </TapCard>
  );
};
