import { MESSAGE_KEY, pausedSinceMessage } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';
import { runningSecondsOf } from '@setvik/shared/workout';
import { useContext } from 'react';

import { OneAtATimeContext, PrimaryButton, TileCard, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useWallTime } from '@/lib/i18n/use-wall-time';
import { useWorkoutName } from '@/lib/i18n/use-workout-name';
import { formatRunningTime } from '@/lib/number-entry/minutes-seconds';

import { useContinueWorkout } from '../hooks/use-continue-workout';
import type { ShownWorkout } from '../hooks/use-running-workout';
import { WorkoutEnd } from './workout-end';

type Props = {
  readonly workout: ShownWorkout;
  /** Since when it is paused, and where its time stands. */
  readonly since: string;
};

/** «На паузе» on «Сегодня» (requirements 5.8), in place of the running card: its time stands. */
export const PausedCard = ({ workout, since }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const oneAtATime = useContext(OneAtATimeContext);
  const paused = t(MESSAGE_KEY.WorkoutPaused);
  const name = useWorkoutName()(workout.programWorkoutName);
  const time = formatRunningTime(runningSecondsOf(workout, Date.parse(since)));
  const sinceText = format(pausedSinceMessage(useWallTime(since)));
  const goOn = useContinueWorkout(workout.id);
  return (
    <TileCard
      testID={WORKOUT_TEST_ID.Paused}
      accessibilityLabel={`${paused}. ${name}. ${time}, ${sinceText}`}
      actions={
        <>
          <PrimaryButton
            testID={WORKOUT_TEST_ID.Resume}
            label={t(MESSAGE_KEY.Continue)}
            onPress={() => {
              oneAtATime(goOn);
            }}
          />
          <WorkoutEnd workoutId={workout.id} isPaused />
        </>
      }
    >
      <UiText size="caption" weight="bold" tone="textSecondary">
        {paused}
      </UiText>
      <UiText size="running" weight="heading">
        {name}
      </UiText>
      <UiText testID={WORKOUT_TEST_ID.Clock} weight="heading" tone="textSecondary">
        {time}
      </UiText>
      <UiText size="caption" tone="textSecondary">
        {sinceText}
      </UiText>
    </TileCard>
  );
};
